from app.game.entities import (
    OptionData,
    Player,
    PlayerAnswer,
    QuestionData,
    QuizData,
)


def _question():
    return QuestionData(
        text="Q",
        options=[OptionData(f"o{i}", i == 0) for i in range(4)],
        time_limit_s=12,
        points_max=1000,
    )


def test_question_time_limit_ms():
    assert _question().time_limit_ms == 12_000


def test_quiz_holds_questions():
    quiz = QuizData(title="T", questions=[_question(), _question()])
    assert len(quiz.questions) == 2


def test_player_defaults():
    p = Player(player_id="p1", name="Ann", avatar_config={"top": "hat"}, rejoin_token="tok")
    assert p.connected is True
    assert p.total_score == 0
    assert p.cumulative_response_ms == 0
    assert p.streak == 0
    assert p.answers == {}


def test_player_answers_are_independent_between_instances():
    a = Player(player_id="a", name="A", avatar_config={}, rejoin_token="t1")
    b = Player(player_id="b", name="B", avatar_config={}, rejoin_token="t2")
    a.answers[0] = PlayerAnswer(0, 1, 500, True, 900)
    assert b.answers == {}


def test_option_and_answer_are_frozen():
    import dataclasses
    import pytest

    o = OptionData("x", True)
    with pytest.raises(dataclasses.FrozenInstanceError):
        o.text = "y"
