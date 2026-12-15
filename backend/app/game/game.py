import time
import uuid
from collections.abc import Callable

from app.game.entities import Player, PlayerAnswer, QuizData
from app.game.phases import GamePhase
from app.game.scoring import compute_points


class InvalidTransition(Exception):
    """Raised when a game method is called from a phase that disallows it."""


def _uuid_hex() -> str:
    return uuid.uuid4().hex


class Game:
    def __init__(
        self,
        pin: str,
        quiz: QuizData,
        clock: Callable[[], float] = time.monotonic,
        id_factory: Callable[[], str] = _uuid_hex,
        token_factory: Callable[[], str] = _uuid_hex,
    ) -> None:
        self.pin = pin
        self.quiz = quiz
        self.clock = clock
        self._id_factory = id_factory
        self._token_factory = token_factory
        self.phase: GamePhase = GamePhase.LOBBY
        self.current_index: int = -1
        self.players: dict[str, Player] = {}
        self._question_started_at: float | None = None

    # --- players ---------------------------------------------------------

    def add_player(self, name: str, avatar_config: dict) -> Player:
        if self.phase in (GamePhase.FINAL_PODIUM, GamePhase.ENDED):
            raise InvalidTransition("cannot join a finished game")
        player = Player(
            player_id=self._id_factory(),
            name=name,
            avatar_config=avatar_config,
            rejoin_token=self._token_factory(),
            joined_before_index=self.current_index + 1,
        )
        self.players[player.player_id] = player
        return player

    def reconnect(self, rejoin_token: str) -> Player | None:
        for player in self.players.values():
            if player.rejoin_token == rejoin_token:
                player.connected = True
                return player
        return None

    def disconnect(self, player_id: str) -> None:
        player = self.players.get(player_id)
        if player is not None:
            player.connected = False

    # --- question flow ---------------------------------------------------

    @property
    def current_question(self):
        if self.current_index < 0:
            raise InvalidTransition("no active question")
        return self.quiz.questions[self.current_index]

    def start(self) -> None:
        if self.phase is not GamePhase.LOBBY:
            raise InvalidTransition("can only start from lobby")
        if not self.quiz.questions:
            raise InvalidTransition("quiz has no questions")
        self.current_index = 0
        self.phase = GamePhase.QUESTION_ACTIVE
        self._question_started_at = self.clock()

    def _elapsed_ms(self) -> int:
        if self._question_started_at is None:
            return 0
        return int((self.clock() - self._question_started_at) * 1000)

    def remaining_ms(self) -> int:
        if self.phase is not GamePhase.QUESTION_ACTIVE:
            return 0
        return max(0, self.current_question.time_limit_ms - self._elapsed_ms())

    def submit_answer(self, player_id: str, option_index: int) -> PlayerAnswer | None:
        if self.phase is not GamePhase.QUESTION_ACTIVE:
            return None
        player = self.players.get(player_id)
        if player is None:
            return None
        if self.current_index in player.answers:
            return None  # first answer wins; ignore the rest
        question = self.current_question
        if not (0 <= option_index < len(question.options)):
            return None
        elapsed = self._elapsed_ms()
        if elapsed > question.time_limit_ms:
            return None  # past the authoritative deadline
        response_ms = min(max(elapsed, 0), question.time_limit_ms)
        is_correct = question.options[option_index].is_correct
        points = compute_points(
            is_correct, response_ms, question.time_limit_ms, question.points_max
        )
        answer = PlayerAnswer(
            question_index=self.current_index,
            option_index=option_index,
            response_ms=response_ms,
            is_correct=is_correct,
            points_awarded=points,
        )
        player.answers[self.current_index] = answer
        return answer

    def _active_participants(self) -> list[Player]:
        return [
            p
            for p in self.players.values()
            if p.connected and p.joined_before_index <= self.current_index
        ]

    def _scored_participants(self) -> list[Player]:
        # Scoring must not depend on current connection state: a player who
        # answered and then disconnected before reveal must still be scored.
        return [
            p
            for p in self.players.values()
            if p.joined_before_index <= self.current_index
        ]

    def all_active_players_answered(self) -> bool:
        participants = self._active_participants()
        if not participants:
            return False
        return all(self.current_index in p.answers for p in participants)

    def answer_distribution(self) -> list[int]:
        counts = [0] * len(self.current_question.options)
        for player in self.players.values():
            answer = player.answers.get(self.current_index)
            if answer is not None:
                counts[answer.option_index] += 1
        return counts

    def correct_option_index(self) -> int:
        for i, opt in enumerate(self.current_question.options):
            if opt.is_correct:
                return i
        raise InvalidTransition("question has no correct option")

    def reveal(self) -> None:
        if self.phase is not GamePhase.QUESTION_ACTIVE:
            raise InvalidTransition("can only reveal an active question")
        for player in self._scored_participants():
            answer = player.answers.get(self.current_index)
            if answer is None:
                player.streak = 0
                continue
            player.total_score += answer.points_awarded
            player.cumulative_response_ms += answer.response_ms
            player.streak = player.streak + 1 if answer.is_correct else 0
        self.phase = GamePhase.QUESTION_REVEAL

    def to_leaderboard(self) -> None:
        if self.phase is not GamePhase.QUESTION_REVEAL:
            raise InvalidTransition("can only show leaderboard after reveal")
        self.phase = GamePhase.LEADERBOARD

    def next(self) -> None:
        if self.phase is not GamePhase.LEADERBOARD:
            raise InvalidTransition("can only advance from the leaderboard")
        if self.current_index + 1 < len(self.quiz.questions):
            self.current_index += 1
            self.phase = GamePhase.QUESTION_ACTIVE
            self._question_started_at = self.clock()
        else:
            self.phase = GamePhase.FINAL_PODIUM

    def end(self) -> None:
        self.phase = GamePhase.ENDED

    @property
    def is_finished(self) -> bool:
        return self.phase in (GamePhase.FINAL_PODIUM, GamePhase.ENDED)

    def leaderboard(self) -> list[dict]:
        ordered = sorted(
            self.players.values(),
            key=lambda p: (-p.total_score, p.cumulative_response_ms),
        )
        return [
            {
                "rank": i + 1,
                "player_id": p.player_id,
                "name": p.name,
                "avatar_config": p.avatar_config,
                "total_score": p.total_score,
                "streak": p.streak,
            }
            for i, p in enumerate(ordered)
        ]

    def _rank_of(self, player_id: str) -> int | None:
        for row in self.leaderboard():
            if row["player_id"] == player_id:
                return row["rank"]
        return None

    # --- snapshots -------------------------------------------------------

    def snapshot(self, player_id: str | None = None) -> dict:
        base = {
            "pin": self.pin,
            "phase": self.phase.value,
            "quiz_title": self.quiz.title,
        }
        if self.phase is GamePhase.LOBBY:
            base["players"] = [
                {"name": p.name, "avatar_config": p.avatar_config}
                for p in self.players.values()
            ]
            return base
        if self.phase is GamePhase.QUESTION_ACTIVE:
            q = self.current_question
            base["question"] = {
                "index": self.current_index,
                "total": len(self.quiz.questions),
                "text": q.text,
                "time_limit_ms": q.time_limit_ms,
                "options": [
                    {"index": i, "text": opt.text} for i, opt in enumerate(q.options)
                ],
            }
            base["remaining_ms"] = self.remaining_ms()
            if player_id is not None:
                player = self.players.get(player_id)
                answered = (
                    player is not None and self.current_index in player.answers
                )
                base["you"] = {"answered": answered}
            return base
        if self.phase is GamePhase.QUESTION_REVEAL:
            base["question_index"] = self.current_index
            base["correct_option_index"] = self.correct_option_index()
            base["distribution"] = self.answer_distribution()
            if player_id is not None:
                player = self.players.get(player_id)
                answer = player.answers.get(self.current_index) if player else None
                base["you"] = {
                    "correct": bool(answer and answer.is_correct),
                    "points_awarded": answer.points_awarded if answer else 0,
                    "total_score": player.total_score if player else 0,
                    "rank": self._rank_of(player_id),
                }
            return base
        if self.phase is GamePhase.LEADERBOARD:
            base["leaderboard"] = self.leaderboard()
            if player_id is not None:
                base["you"] = {"rank": self._rank_of(player_id)}
            return base
        if self.phase is GamePhase.FINAL_PODIUM:
            board = self.leaderboard()
            base["leaderboard"] = board
            base["podium"] = board[:3]
            if player_id is not None:
                base["you"] = {"rank": self._rank_of(player_id)}
            return base
        return base
