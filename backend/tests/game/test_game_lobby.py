import pytest

from app.game.entities import OptionData, QuestionData, QuizData
from app.game.game import Game, InvalidTransition
from app.game.phases import GamePhase


def _quiz(n=2):
    return QuizData(
        title="T",
        questions=[
            QuestionData(
                text=f"Q{i}",
                options=[OptionData(f"q{i}o{j}", j == 0) for j in range(4)],
                time_limit_s=10,
                points_max=1000,
            )
            for i in range(n)
        ],
    )


class FakeClock:
    def __init__(self, t=0.0):
        self.t = t

    def __call__(self):
        return self.t


def _game(n=2, clock=None):
    return Game(pin="1234", quiz=_quiz(n), clock=clock or FakeClock())


def test_new_game_is_in_lobby():
    g = _game()
    assert g.phase is GamePhase.LOBBY
    assert g.current_index == -1


def test_add_player_returns_player_with_token():
    g = _game()
    p = g.add_player("Ann", {"top": "hat"})
    assert p.name == "Ann"
    assert p.rejoin_token
    assert g.players[p.player_id] is p


def test_reconnect_by_token():
    g = _game()
    p = g.add_player("Ann", {})
    g.disconnect(p.player_id)
    assert g.players[p.player_id].connected is False
    back = g.reconnect(p.rejoin_token)
    assert back is p and back.connected is True


def test_reconnect_unknown_token_returns_none():
    assert _game().reconnect("nope") is None


def test_start_moves_to_first_question():
    g = _game()
    g.start()
    assert g.phase is GamePhase.QUESTION_ACTIVE
    assert g.current_index == 0
    assert g.current_question.text == "Q0"


def test_start_twice_raises():
    g = _game()
    g.start()
    with pytest.raises(InvalidTransition):
        g.start()


def test_remaining_ms_counts_down_with_clock():
    clock = FakeClock(100.0)
    g = _game(clock=clock)
    g.start()
    assert g.remaining_ms() == 10_000
    clock.t = 103.0
    assert g.remaining_ms() == 7_000
    clock.t = 999.0
    assert g.remaining_ms() == 0


def test_lobby_snapshot_lists_players():
    g = _game()
    g.add_player("Ann", {"top": "hat"})
    g.add_player("Bob", {"top": "cap"})
    snap = g.snapshot()
    assert snap["phase"] == GamePhase.LOBBY.value
    assert {p["name"] for p in snap["players"]} == {"Ann", "Bob"}


def test_active_snapshot_hides_correct_option():
    clock = FakeClock(100.0)
    g = _game(clock=clock)
    p = g.add_player("Ann", {})
    g.start()
    clock.t = 102.0
    snap = g.snapshot(p.player_id)
    assert snap["phase"] == GamePhase.QUESTION_ACTIVE.value
    assert snap["question"]["text"] == "Q0"
    assert snap["question"]["index"] == 0
    assert snap["question"]["total"] == 2
    assert snap["remaining_ms"] == 8_000
    # Options must NOT leak correctness.
    for opt in snap["question"]["options"]:
        assert "is_correct" not in opt
        assert set(opt.keys()) == {"index", "text"}
    assert snap["you"]["answered"] is False
