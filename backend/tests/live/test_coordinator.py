import pytest

from app.game import GameManager, GamePhase, OptionData, QuestionData, QuizData
from app.live.coordinator import (
    ENDED_TTL_S,
    IDLE_TTL_S,
    PODIUM_TTL_S,
    GameCoordinator,
)


class FakeEmitter:
    def __init__(self):
        self.events: list[tuple[str, dict, str]] = []

    async def emit(self, event, data, room):
        self.events.append((event, data, room))

    def states_for(self, room):
        return [d for (e, d, r) in self.events if e == "game:state" and r == room]


class FakeScheduler:
    def __init__(self):
        self.scheduled: dict[str, tuple[float, object]] = {}

    def schedule(self, key, delay_s, callback):
        self.scheduled[key] = (delay_s, callback)

    def cancel(self, key):
        self.scheduled.pop(key, None)

    async def fire(self, key):
        _, callback = self.scheduled.pop(key)
        await callback()


class Clock:
    def __init__(self, t=100.0):
        self.t = t

    def __call__(self):
        return self.t


def _quiz(n=1):
    return QuizData(
        title="T",
        questions=[
            QuestionData(
                text=f"Q{i}",
                options=[OptionData(f"q{i}o{j}", j == 1) for j in range(4)],
                time_limit_s=10,
                points_max=1000,
            )
            for i in range(n)
        ],
    )


def _setup(n=1, clock=None):
    clock = clock or Clock()
    mgr = GameManager(clock=clock)
    game = mgr.create_game(_quiz(n))
    emitter = FakeEmitter()
    scheduler = FakeScheduler()
    persisted = []

    async def persist(g, quiz_id):
        persisted.append((g, quiz_id))

    coord = GameCoordinator(mgr, emitter, scheduler, persist)
    return coord, game, emitter, scheduler, clock, persisted


async def test_join_broadcasts_lobby_and_returns_identity():
    coord, game, emitter, _, _, _ = _setup()
    ident = await coord.join(game.pin, "Ann", {"top": "hat"})
    assert set(ident) == {"player_id", "rejoin_token"}
    host_states = emitter.states_for(f"{game.pin}:host")
    assert host_states[-1]["phase"] == GamePhase.LOBBY.value
    assert any(p["name"] == "Ann" for p in host_states[-1]["players"])


async def test_join_unknown_pin_returns_none():
    coord, game, *_ = _setup()
    assert await coord.join("0000", "X", {}) is None


async def test_start_schedules_timer_and_pushes_question():
    coord, game, emitter, scheduler, _, _ = _setup()
    ident = await coord.join(game.pin, "Ann", {})
    await coord.start(game.pin)
    assert game.pin in scheduler.scheduled
    delay, _cb = scheduler.scheduled[game.pin]
    assert delay == 10  # time_limit_s
    player_room = f"player:{ident['player_id']}"
    assert emitter.states_for(player_room)[-1]["phase"] == GamePhase.QUESTION_ACTIVE.value


async def test_all_answered_triggers_early_reveal_and_cancels_timer():
    coord, game, emitter, scheduler, _, _ = _setup()
    ident = await coord.join(game.pin, "Ann", {})
    await coord.start(game.pin)
    accepted = await coord.submit_answer(game.pin, ident["player_id"], 1)
    assert accepted is True
    assert game.phase is GamePhase.QUESTION_REVEAL
    assert game.pin not in scheduler.scheduled  # timer cancelled
    you = emitter.states_for(f"player:{ident['player_id']}")[-1]["you"]
    assert you["correct"] is True and you["points_awarded"] == 1000


async def test_timer_firing_reveals():
    coord, game, emitter, scheduler, _, _ = _setup()
    ident = await coord.join(game.pin, "Ann", {})
    await coord.start(game.pin)
    await scheduler.fire(game.pin)  # simulate the deadline elapsing
    assert game.phase is GamePhase.QUESTION_REVEAL


async def test_full_flow_persists_once_on_final():
    coord, game, emitter, scheduler, _, persisted = _setup(n=1)
    ident = await coord.join(game.pin, "Ann", {})
    coord.set_quiz_id(game.pin, 42)
    await coord.start(game.pin)
    await coord.submit_answer(game.pin, ident["player_id"], 1)  # -> reveal
    await coord.show_leaderboard(game.pin)
    await coord.next(game.pin)  # -> final
    assert game.phase is GamePhase.FINAL_PODIUM
    assert len(persisted) == 1
    assert persisted[0][1] == 42
    # ending again does not persist twice
    await coord.end(game.pin)
    assert len(persisted) == 1


async def test_double_start_is_harmless():
    coord, game, *_ = _setup()
    await coord.join(game.pin, "Ann", {})
    await coord.start(game.pin)
    await coord.start(game.pin)  # InvalidTransition swallowed
    assert game.phase is GamePhase.QUESTION_ACTIVE


async def test_rejoin_restores_player():
    coord, game, emitter, _, _, _ = _setup()
    ident = await coord.join(game.pin, "Ann", {})
    game.disconnect(ident["player_id"])
    pid = await coord.rejoin(game.pin, ident["rejoin_token"])
    assert pid == ident["player_id"]
    assert game.players[pid].connected is True


async def test_disconnect_of_last_unanswered_triggers_reveal():
    coord, game, emitter, scheduler, _, _ = _setup()
    a = await coord.join(game.pin, "A", {})
    b = await coord.join(game.pin, "B", {})
    await coord.start(game.pin)
    await coord.submit_answer(game.pin, a["player_id"], 1)  # A answered, B hasn't
    from app.game import GamePhase
    assert game.phase is GamePhase.QUESTION_ACTIVE
    # B drops before answering -> now all *remaining connected* players answered
    await coord.disconnect(game.pin, b["player_id"])
    assert game.phase is GamePhase.QUESTION_REVEAL
    assert game.pin not in scheduler.scheduled  # timer cancelled by reveal


async def _play_to_podium(coord, pin):
    await coord.start(pin)
    await coord.reveal(pin)
    await coord.show_leaderboard(pin)
    await coord.next(pin)


async def test_join_cleans_name_and_avatar():
    coord, game, *_ = _setup()
    await coord.join(game.pin, "x" * 81, {"top": "hat", "eyes": "<script>", "n": 5})
    [player] = game.players.values()
    assert player.name == "x" * 20
    assert player.avatar_config == {"top": "hat"}


async def test_podium_shows_and_save_is_retried_when_the_database_fails():
    coord, game, emitter, *_ = _setup()
    attempts = []

    async def failing_once(g, quiz_id):
        attempts.append(g.pin)
        if len(attempts) == 1:
            raise RuntimeError("db down")

    coord._persist = failing_once
    await coord.join(game.pin, "Ann", {})
    await _play_to_podium(coord, game.pin)
    assert emitter.states_for(f"{game.pin}:host")[-1]["phase"] == "final_podium"
    await coord.end(game.pin)
    await coord.end(game.pin)
    assert len(attempts) == 2


async def test_ending_from_the_lobby_saves_nothing():
    coord, game, _, _, _, persisted = _setup()
    await coord.end(game.pin)
    assert game.phase is GamePhase.ENDED
    assert persisted == []


@pytest.mark.parametrize(
    "reach, ttl",
    [("lobby", IDLE_TTL_S), ("podium", PODIUM_TTL_S), ("ended", ENDED_TTL_S)],
)
async def test_stale_games_are_dropped_on_next_create(reach, ttl):
    coord, _, _, _, clock, _ = _setup()
    game = coord.create_game(_quiz(), 1)
    if reach == "podium":
        await _play_to_podium(coord, game.pin)
    elif reach == "ended":
        await coord.end(game.pin)

    clock.t += ttl - 1
    coord.create_game(_quiz(), 1)
    assert coord._manager.get(game.pin) is game
    clock.t += 1
    coord.create_game(_quiz(), 1)
    assert coord._manager.get(game.pin) is not game
