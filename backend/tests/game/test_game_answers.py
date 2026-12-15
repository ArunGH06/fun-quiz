from app.game.entities import OptionData, QuestionData, QuizData
from app.game.game import Game
from app.game.phases import GamePhase


class FakeClock:
    def __init__(self, t=0.0):
        self.t = t

    def __call__(self):
        return self.t


def _quiz():
    return QuizData(
        title="T",
        questions=[
            QuestionData(
                text="Q0",
                options=[OptionData(f"o{j}", j == 1) for j in range(4)],  # correct=1
                time_limit_s=10,
                points_max=1000,
            )
        ],
    )


def _game(clock):
    return Game(pin="1", quiz=_quiz(), clock=clock)


def test_correct_answer_is_recorded_with_points():
    clock = FakeClock(100.0)
    g = _game(clock)
    p = g.add_player("Ann", {})
    g.start()
    clock.t = 100.0  # instant
    ans = g.submit_answer(p.player_id, 1)
    assert ans is not None
    assert ans.is_correct is True
    assert ans.points_awarded == 1000
    assert ans.response_ms == 0
    assert p.answers[0] is ans


def test_wrong_answer_records_zero_points():
    clock = FakeClock(100.0)
    g = _game(clock)
    p = g.add_player("Ann", {})
    g.start()
    ans = g.submit_answer(p.player_id, 0)
    assert ans.is_correct is False
    assert ans.points_awarded == 0


def test_second_answer_is_ignored():
    clock = FakeClock(100.0)
    g = _game(clock)
    p = g.add_player("Ann", {})
    g.start()
    first = g.submit_answer(p.player_id, 1)
    second = g.submit_answer(p.player_id, 0)
    assert second is None
    assert p.answers[0] is first


def test_answer_after_deadline_is_rejected():
    clock = FakeClock(100.0)
    g = _game(clock)
    p = g.add_player("Ann", {})
    g.start()
    clock.t = 111.0  # 11s > 10s limit
    assert g.submit_answer(p.player_id, 1) is None
    assert 0 not in p.answers


def test_answer_when_not_active_is_rejected():
    g = _game(FakeClock())
    p = g.add_player("Ann", {})  # still lobby
    assert g.submit_answer(p.player_id, 1) is None


def test_out_of_range_option_is_rejected():
    g = _game(FakeClock(100.0))
    p = g.add_player("Ann", {})
    g.start()
    assert g.submit_answer(p.player_id, 9) is None
    assert g.submit_answer(p.player_id, -1) is None


def test_unknown_player_is_rejected():
    g = _game(FakeClock(100.0))
    g.start()
    assert g.submit_answer("ghost", 1) is None


def test_all_active_players_answered():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    b = g.add_player("B", {})
    g.start()
    assert g.all_active_players_answered() is False
    g.submit_answer(a.player_id, 1)
    assert g.all_active_players_answered() is False
    g.submit_answer(b.player_id, 0)
    assert g.all_active_players_answered() is True


def test_disconnected_player_does_not_block_all_answered():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    b = g.add_player("B", {})
    g.start()
    g.submit_answer(a.player_id, 1)
    g.disconnect(b.player_id)
    assert g.all_active_players_answered() is True


def test_answer_distribution_counts_by_option():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    b = g.add_player("B", {})
    c = g.add_player("C", {})
    g.start()
    g.submit_answer(a.player_id, 1)
    g.submit_answer(b.player_id, 1)
    g.submit_answer(c.player_id, 3)
    assert g.answer_distribution() == [0, 2, 0, 1]
