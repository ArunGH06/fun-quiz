import logging

from app.game import Game, GameManager, GamePhase, InvalidTransition
from app.live.player_input import clean_avatar, clean_name
from app.live.reactions import REACTION_COOLDOWN_S, REACTION_EMOJIS
from app.live.seams import Emitter, Scheduler

logger = logging.getLogger(__name__)

# How long a game may sit untouched before it is dropped from memory.
ENDED_TTL_S = 10 * 60
PODIUM_TTL_S = 60 * 60
IDLE_TTL_S = 6 * 60 * 60


class GameCoordinator:
    def __init__(self, manager: GameManager, emitter: Emitter, scheduler: Scheduler, persist=None):
        self._manager = manager
        self._emitter = emitter
        self._scheduler = scheduler
        self._persist = persist
        self._quiz_ids: dict[str, int | None] = {}
        self._persisted: set[str] = set()
        # pin -> manager.now() of the last join or phase change.
        self._touched_at: dict[str, float] = {}
        # player_id -> clock() of that player's last accepted reaction.
        self._last_reaction_at: dict[str, float] = {}

    def set_quiz_id(self, pin: str, quiz_id: int | None) -> None:
        self._quiz_ids[pin] = quiz_id

    def create_game(self, quiz_data, quiz_id: int | None = None):
        """Create a live game from engine QuizData and remember its quiz_id."""
        self._drop_stale_games()
        game = self._manager.create_game(quiz_data)
        self._quiz_ids[game.pin] = quiz_id
        self._touch(game.pin)
        return game

    def _touch(self, pin: str) -> None:
        self._touched_at[pin] = self._manager.now()

    def _drop_stale_games(self) -> None:
        """Forget finished and abandoned games.

        Run on each create, which is the only thing that grows memory, so no
        background task is needed.
        """
        now = self._manager.now()
        for pin in self._manager.active_pins():
            game = self._manager.get(pin)
            if game.phase is GamePhase.ENDED:
                ttl = ENDED_TTL_S
            elif game.phase is GamePhase.FINAL_PODIUM:
                ttl = PODIUM_TTL_S
            else:
                ttl = IDLE_TTL_S
            if now - self._touched_at.setdefault(pin, now) < ttl:
                continue
            self._scheduler.cancel(pin)
            for player_id in game.players:
                self._last_reaction_at.pop(player_id, None)
            self._quiz_ids.pop(pin, None)
            self._persisted.discard(pin)
            self._touched_at.pop(pin, None)
            self._manager.remove(pin)

    # --- broadcasting ----------------------------------------------------

    async def broadcast(self, pin: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        for player in game.players.values():
            await self._emitter.emit(
                "game:state", game.snapshot(player.player_id), f"player:{player.player_id}"
            )
        host_state = game.snapshot(None)
        await self._emitter.emit("game:state", host_state, f"{pin}:host")
        await self._emitter.emit("game:state", host_state, f"{pin}:admin")

    # --- player actions --------------------------------------------------

    async def join(self, pin: str, name: object, avatar_config: object) -> dict | None:
        game = self._manager.get(pin)
        if game is None:
            return None
        try:
            player = game.add_player(clean_name(name), clean_avatar(avatar_config))
        except InvalidTransition:
            return None
        self._touch(pin)
        await self.broadcast(pin)
        return {"player_id": player.player_id, "rejoin_token": player.rejoin_token}

    async def rejoin(self, pin: str, rejoin_token: str) -> str | None:
        game = self._manager.get(pin)
        if game is None:
            return None
        player = game.reconnect(rejoin_token)
        if player is None:
            return None
        self._touch(pin)
        await self.broadcast(pin)
        return player.player_id

    async def disconnect(self, pin: str, player_id: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        game.disconnect(player_id)
        # A disconnect can make the remaining connected players "all answered".
        if game.phase is GamePhase.QUESTION_ACTIVE and game.all_active_players_answered():
            await self.reveal(pin)
        else:
            await self.broadcast(pin)

    async def submit_answer(self, pin: str, player_id: str, option_index: int) -> bool:
        game = self._manager.get(pin)
        if game is None:
            return False
        answer = game.submit_answer(player_id, option_index)
        if answer is None:
            return False
        # Only broadcast when the phase actually changes (everyone answered ->
        # reveal). Broadcasting on every individual answer would push a fresh
        # snapshot to all players and reset their countdown timers. The
        # answering player's "locked" UI is handled locally on the client.
        if game.all_active_players_answered():
            await self.reveal(pin)
        return True

    async def send_reaction(self, pin: str, player_id: str, emoji: str) -> bool:
        """Fan a player's emoji out to the host screen only.

        Deliberately does NOT call broadcast(): pushing a game:state snapshot
        would reset every client's countdown timer (see submit_answer). Reactions
        are ephemeral and never enter the snapshot.
        """
        game = self._manager.get(pin)
        if game is None or game.phase is GamePhase.ENDED:
            return False
        if emoji not in REACTION_EMOJIS:
            return False
        player = game.players.get(player_id)
        if player is None:
            return False
        now = game.clock()
        last = self._last_reaction_at.get(player_id)
        if last is not None and now - last < REACTION_COOLDOWN_S:
            return False
        self._last_reaction_at[player_id] = now
        await self._emitter.emit(
            "reaction:new",
            {
                "player_id": player.player_id,
                "name": player.name,
                "avatar_config": player.avatar_config,
                "emoji": emoji,
            },
            f"{pin}:host",
        )
        return True

    # --- admin transitions ----------------------------------------------

    async def start(self, pin: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        try:
            game.start()
        except InvalidTransition:
            return
        self._touch(pin)
        self._schedule_reveal(game)
        await self.broadcast(pin)

    async def reveal(self, pin: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        try:
            game.reveal()
        except InvalidTransition:
            return
        self._touch(pin)
        self._scheduler.cancel(pin)
        await self.broadcast(pin)

    async def show_leaderboard(self, pin: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        try:
            game.to_leaderboard()
        except InvalidTransition:
            return
        self._touch(pin)
        await self.broadcast(pin)

    async def next(self, pin: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        try:
            game.next()
        except InvalidTransition:
            return
        self._touch(pin)
        if game.phase is GamePhase.QUESTION_ACTIVE:
            self._schedule_reveal(game)
        # Show the podium first: nobody should wait on the database for it.
        await self.broadcast(pin)
        if game.phase is GamePhase.FINAL_PODIUM:
            await self._finish(pin)

    async def end(self, pin: str) -> None:
        game = self._manager.get(pin)
        if game is None:
            return
        game.end()
        self._touch(pin)
        self._scheduler.cancel(pin)
        # Drop this game's cooldown entries so the map doesn't grow without
        # bound across games on a long-running server.
        for player_id in game.players:
            self._last_reaction_at.pop(player_id, None)
        await self.broadcast(pin)
        await self._finish(pin)

    # --- helpers ---------------------------------------------------------

    def _schedule_reveal(self, game: Game) -> None:
        delay = game.current_question.time_limit_s
        self._scheduler.schedule(game.pin, delay, lambda: self.reveal(game.pin))

    async def _finish(self, pin: str) -> None:
        if pin in self._persisted or self._persist is None:
            return
        game = self._manager.get(pin)
        if game is None:
            return
        if game.current_index < 0:
            return  # ended from the lobby, so there are no results
        self._persisted.add(pin)
        try:
            await self._persist(game, self._quiz_ids.get(pin))
        except Exception:
            # The live game matters more than its record. Un-mark it so ending
            # the game after the podium tries once more.
            self._persisted.discard(pin)
            logger.exception("could not save results for game %s", pin)
