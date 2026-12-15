from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

# Lengths match the column sizes in models.py. NUL is excluded because Postgres
# text columns reject it.
_NO_NUL = r"^[^\x00]*$"


def _text(max_length: int):
    return Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=max_length, pattern=_NO_NUL
        ),
    ]


Title = _text(200)
QuestionText = _text(500)
OptionText = _text(300)
Description = Annotated[str, StringConstraints(max_length=1000, pattern=_NO_NUL)]
TimeLimit = Annotated[int, Field(ge=1, le=600)]
Points = Annotated[int, Field(ge=1, le=100_000)]


class OptionIn(BaseModel):
    text: OptionText
    is_correct: bool = False


class QuestionIn(BaseModel):
    text: QuestionText
    time_limit_s: TimeLimit | None = None
    points_max: Points | None = None
    options: list[OptionIn]

    @field_validator("options")
    @classmethod
    def _exactly_four_one_correct(cls, v: list[OptionIn]) -> list[OptionIn]:
        if len(v) != 4:
            raise ValueError("a question must have exactly 4 options")
        if sum(o.is_correct for o in v) != 1:
            raise ValueError("a question must have exactly 1 correct option")
        return v


class QuizIn(BaseModel):
    title: Title
    description: Description | None = None
    default_time_limit_s: TimeLimit = 12
    default_points_max: Points = 1000
    questions: list[QuestionIn] = Field(default=[], max_length=500)


class OptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str
    is_correct: bool
    order_index: int


class QuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str
    time_limit_s: int | None
    points_max: int | None
    order_index: int
    options: list[OptionOut]


class QuizOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str | None
    default_time_limit_s: int
    default_points_max: int
    created_at: datetime
    questions: list[QuestionOut]


class QuizSummary(BaseModel):
    id: int
    title: str
    description: str | None
    question_count: int
