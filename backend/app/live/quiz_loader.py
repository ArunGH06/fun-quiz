import random

from app.game import OptionData, QuestionData, QuizData
from app.models import Quiz


def build_quiz_data(
    quiz: Quiz,
    shuffle_options: bool = False,
    rng: random.Random | None = None,
) -> QuizData:
    """Convert a persisted Quiz (with questions/options loaded) into the
    engine's immutable QuizData, resolving nullable per-question settings to
    the quiz defaults and validating the one-correct-option invariant.

    When ``shuffle_options`` is set, each question's options are shuffled (the
    `is_correct` flag travels with its option), so the correct answer isn't
    always in the same position. Shuffle once per game — the same order is used
    for every player and the host so distributions and the revealed correct
    index stay consistent.
    """
    _rng = rng or random.Random()
    questions: list[QuestionData] = []
    for question in quiz.questions:
        options = [
            OptionData(text=o.text, is_correct=o.is_correct) for o in question.options
        ]
        correct = sum(1 for o in options if o.is_correct)
        if len(options) == 0:
            raise ValueError(f"question {question.order_index} has no options")
        if correct != 1:
            raise ValueError(
                f"question {question.order_index} must have exactly 1 correct option, got {correct}"
            )
        if shuffle_options:
            _rng.shuffle(options)
        questions.append(
            QuestionData(
                text=question.text,
                options=options,
                time_limit_s=question.time_limit_s or quiz.default_time_limit_s,
                points_max=question.points_max or quiz.default_points_max,
            )
        )
    return QuizData(title=quiz.title, questions=questions)
