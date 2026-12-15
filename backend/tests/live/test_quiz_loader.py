import random

import pytest

from app.live.quiz_loader import build_quiz_data
from app.models import Option, Question, Quiz


def _orm_quiz(correct_counts=(1,)):
    quiz = Quiz(
        title="Movies",
        default_time_limit_s=15,
        default_points_max=800,
    )
    quiz.questions = []
    for qi, cc in enumerate(correct_counts):
        q = Question(order_index=qi, text=f"Q{qi}", time_limit_s=None, points_max=None)
        q.options = [
            Option(order_index=oi, text=f"o{oi}", is_correct=(oi < cc)) for oi in range(4)
        ]
        quiz.questions.append(q)
    return quiz


def test_shuffle_moves_correct_option_but_keeps_invariant():
    # Every question here has the correct option at index 0. Shuffling must
    # move it off index 0 for at least one question, while keeping exactly one
    # correct option and the same set of option texts per question.
    quiz = _orm_quiz(correct_counts=(1,) * 8)
    data = build_quiz_data(quiz, shuffle_options=True, rng=random.Random(7))
    correct_indices = []
    for q in data.questions:
        assert sum(1 for o in q.options if o.is_correct) == 1
        assert {o.text for o in q.options} == {"o0", "o1", "o2", "o3"}
        correct_indices.append(next(i for i, o in enumerate(q.options) if o.is_correct))
    assert any(i != 0 for i in correct_indices)  # not all stuck at A


def test_no_shuffle_preserves_order_by_default():
    data = build_quiz_data(_orm_quiz(correct_counts=(1,)))
    assert [o.text for o in data.questions[0].options] == ["o0", "o1", "o2", "o3"]


def test_resolves_defaults_and_preserves_order():
    data = build_quiz_data(_orm_quiz())
    assert data.title == "Movies"
    assert len(data.questions) == 1
    q = data.questions[0]
    assert q.time_limit_s == 15  # resolved from quiz default
    assert q.points_max == 800
    assert [o.text for o in q.options] == ["o0", "o1", "o2", "o3"]
    assert q.options[0].is_correct is True


def test_per_question_overrides_win():
    quiz = _orm_quiz()
    quiz.questions[0].time_limit_s = 5
    quiz.questions[0].points_max = 2000
    q = build_quiz_data(quiz).questions[0]
    assert q.time_limit_s == 5 and q.points_max == 2000


def test_rejects_wrong_correct_count():
    with pytest.raises(ValueError):
        build_quiz_data(_orm_quiz(correct_counts=(2,)))
    with pytest.raises(ValueError):
        build_quiz_data(_orm_quiz(correct_counts=(0,)))
