import pytest
from pydantic import ValidationError

from app.schemas import QuestionIn, OptionIn


def _opts(correct_count=1, n=4):
    return [OptionIn(text=str(i), is_correct=(i < correct_count)) for i in range(n)]


def test_question_requires_exactly_four_options():
    with pytest.raises(ValidationError):
        QuestionIn(text="Q", options=_opts(n=3))


def test_question_requires_exactly_one_correct():
    with pytest.raises(ValidationError):
        QuestionIn(text="Q", options=_opts(correct_count=2))
    with pytest.raises(ValidationError):
        QuestionIn(text="Q", options=_opts(correct_count=0))


def test_valid_question_passes():
    q = QuestionIn(text="Q", options=_opts())
    assert len(q.options) == 4
