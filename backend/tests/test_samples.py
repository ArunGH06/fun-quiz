from sqlalchemy import func, select

from app.live.quiz_loader import build_quiz_data
from app.models import AppMeta, Quiz
from app.routers.quizzes import build_quiz
from app.samples import MARKER_KEY, load_sample_quizzes, seed_sample_quizzes


async def _titles(session) -> list[str]:
    return list(await session.scalars(select(Quiz.title).order_by(Quiz.id)))


# --- content ----------------------------------------------------------------


def test_the_three_sample_quizzes_load_in_order_with_their_question_counts():
    quizzes = load_sample_quizzes()
    assert [(q.title, len(q.questions)) for q in quizzes] == [
        ("🏏 Cricket Classics (sample)", 10),
        ("🌍 World Capitals (sample)", 20),
        ("🧠 General Knowledge (sample)", 10),
    ]


def test_sample_questions_are_unambiguous():
    for quiz in load_sample_quizzes():
        texts = [q.text for q in quiz.questions]
        assert len(texts) == len(set(texts)), f"repeated question in {quiz.title}"
        for q in quiz.questions:
            options = [o.text.casefold() for o in q.options]
            assert len(options) == len(set(options)), f"repeated option in: {q.text}"


def test_sample_quizzes_can_be_played():
    for payload in load_sample_quizzes():
        data = build_quiz_data(build_quiz(payload), shuffle_options=True)
        assert len(data.questions) == len(payload.questions)


# --- seeding ----------------------------------------------------------------


async def test_a_new_database_gets_the_samples(session):
    added = await seed_sample_quizzes(session)
    assert added == 3
    assert await _titles(session) == [q.title for q in load_sample_quizzes()]
    assert await session.get(AppMeta, MARKER_KEY) is not None


async def test_samples_are_added_only_once(session):
    await seed_sample_quizzes(session)
    assert await seed_sample_quizzes(session) == 0
    assert await session.scalar(select(func.count()).select_from(Quiz)) == 3


async def test_deleted_samples_do_not_come_back(session):
    await seed_sample_quizzes(session)
    for quiz in await session.scalars(select(Quiz)):
        await session.delete(quiz)
    await session.commit()

    assert await seed_sample_quizzes(session) == 0
    assert await _titles(session) == []


async def test_an_existing_install_with_quizzes_is_left_alone(session):
    session.add(Quiz(title="My own quiz"))
    await session.commit()

    assert await seed_sample_quizzes(session) == 0
    assert await _titles(session) == ["My own quiz"]
    # Marked as done, so deleting "My own quiz" later doesn't bring samples in.
    assert await session.get(AppMeta, MARKER_KEY) is not None


async def test_turning_samples_off_adds_nothing(session):
    assert await seed_sample_quizzes(session, enabled=False) == 0
    assert await _titles(session) == []
