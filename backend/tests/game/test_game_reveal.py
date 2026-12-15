import pytest

from app.game.entities import OptionData, QuestionData, QuizData
from app.game.game import Game, InvalidTransition
from app.game.phases import GamePhase


class FakeClock:
    def __init__(self, t=0.0):
        self.t = t

    def __call__(self):
        return self.t


def _quiz(n=2):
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


def _game(clock, n=2):
    return Game(pin="1", quiz=_quiz(n), clock=clock)


def test_reveal_applies_scores_and_streak():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    b = g.add_player("B", {})
    g.start()
    g.submit_answer(a.player_id, 1)  # correct, instant -> 1000
    g.submit_answer(b.player_id, 0)  # wrong -> 0
    g.reveal()
    assert g.phase is GamePhase.QUESTION_REVEAL
    assert a.total_score == 1000
    assert a.streak == 1
    assert b.total_score == 0
    assert b.streak == 0


def test_non_answerer_resets_streak():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    g.start()
    g.submit_answer(a.player_id, 1)
    g.reveal()
    assert a.streak == 1
    g.to_leaderboard()
    g.next()  # question 1
    # a does not answer this time
    g.reveal()
    assert a.streak == 0


def test_leaderboard_orders_by_score_then_speed():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    b = g.add_player("B", {})
    g.start()
    # both correct, but B answers slightly later -> B earns fewer points
    clock.t = 100.0
    g.submit_answer(a.player_id, 1)
    clock.t = 101.0
    g.submit_answer(b.player_id, 1)
    g.reveal()
    board = g.leaderboard()
    # A has the higher score (faster answer -> more points) -> rank 1
    assert [row["name"] for row in board] == ["A", "B"]
    assert board[0]["rank"] == 1 and board[1]["rank"] == 2


def test_leaderboard_tiebreak_on_equal_score_prefers_faster():
    clock = FakeClock(100.0)
    g = _game(clock)
    slow = g.add_player("Slow", {})
    fast = g.add_player("Fast", {})
    # Equal total score, but different cumulative response times (set directly
    # to isolate the tiebreak from the scoring formula).
    slow.total_score = fast.total_score = 500
    slow.cumulative_response_ms = 8_000
    fast.cumulative_response_ms = 3_000
    board = g.leaderboard()
    assert [row["name"] for row in board] == ["Fast", "Slow"]


def test_reveal_snapshot_shows_correct_and_distribution_and_you():
    clock = FakeClock(100.0)
    g = _game(clock)
    a = g.add_player("A", {})
    g.start()
    g.submit_answer(a.player_id, 1)
    g.reveal()
    snap = g.snapshot(a.player_id)
    assert snap["phase"] == GamePhase.QUESTION_REVEAL.value
    assert snap["correct_option_index"] == 1
    assert snap["distribution"] == [0, 1, 0, 0]
    assert snap["you"]["correct"] is True
    assert snap["you"]["points_awarded"] == 1000
    assert snap["you"]["total_score"] == 1000
    assert snap["you"]["rank"] == 1


def test_next_advances_then_finishes():
    clock = FakeClock(100.0)
    g = _game(clock, n=1)
    g.add_player("A", {})
    g.start()
    g.reveal()
    g.to_leaderboard()
    g.next()  # only 1 question -> final
    assert g.phase is GamePhase.FINAL_PODIUM
    assert g.is_finished is True


def test_final_snapshot_has_podium():
    clock = FakeClock(100.0)
    g = _game(clock, n=1)
    players = [g.add_player(n, {}) for n in ("A", "B", "C", "D")]
    g.start()
    # distinct scores by answering at different times (all correct)
    for i, p in enumerate(players):
        clock.t = 100.0 + i  # later = fewer points
        g.submit_answer(p.player_id, 1)
    g.reveal()
    g.to_leaderboard()
    g.next()
    snap = g.snapshot()
    assert snap["phase"] == GamePhase.FINAL_PODIUM.value
    assert len(snap["podium"]) == 3
    assert snap["podium"][0]["name"] == "A"  # fastest -> most points
    assert len(snap["leaderboard"]) == 4


def test_transition_guards():
    g = _game(FakeClock(100.0), n=1)
    with pytest.raises(InvalidTransition):
        g.reveal()  # not active yet
    g.start()
    with pytest.raises(InvalidTransition):
        g.to_leaderboard()  # not revealed yet
    with pytest.raises(InvalidTransition):
        g.next()  # not on leaderboard yet


def test_end_from_any_phase():
    g = _game(FakeClock(100.0))
    g.end()
    assert g.phase is GamePhase.ENDED
    assert g.is_finished is True


def test_latecomer_plays_from_next_question():
    clock = FakeClock(100.0)
    g = _game(clock, n=2)
    a = g.add_player("A", {})  # joined in lobby -> plays Q0
    g.start()
    b = g.add_player("B", {})  # joined mid-Q0 -> first plays Q1
    assert b.joined_before_index == 1
    # B must NOT block auto-advance on Q0.
    g.submit_answer(a.player_id, 1)
    assert g.all_active_players_answered() is True
    g.reveal()
    # B was not a participant on Q0: no answer, no score.
    assert 0 not in b.answers
    assert b.total_score == 0
    g.to_leaderboard()
    g.next()  # -> Q1
    # Now B is a participant and can be scored.
    clock.t = 100.0
    ans = g.submit_answer(b.player_id, 1)
    assert ans is not None and ans.is_correct is True
    g.reveal()
    assert b.total_score == 1000


def test_answer_then_disconnect_then_reveal_preserves_score():
    clock = FakeClock(100.0)
    g = _game(clock, n=1)
    a = g.add_player("A", {})
    g.start()
    clock.t = 100.0  # instant -> 1000
    g.submit_answer(a.player_id, 1)
    g.disconnect(a.player_id)  # leaves before reveal
    g.reveal()
    # Stored points must survive the disconnect.
    assert a.total_score == 1000
    assert a.streak == 1
    # Reconnect and confirm the leaderboard/snapshot still reflects the score.
    back = g.reconnect(a.rejoin_token)
    assert back is a
    board = g.leaderboard()
    assert board[0]["name"] == "A"
    assert board[0]["total_score"] == 1000
    snap = g.snapshot(a.player_id)
    assert snap["you"]["total_score"] == 1000
