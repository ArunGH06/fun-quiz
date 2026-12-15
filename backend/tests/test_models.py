from sqlalchemy import text

from app.models import Option, Question, Quiz


async def test_session_can_query(session):
    result = await session.execute(text("SELECT 1"))
    assert result.scalar_one() == 1


async def test_create_quiz_with_questions_and_options(session):
    quiz = Quiz(title="Movies", description="Film trivia")
    q = Question(order_index=0, text="Best picture 1994?")
    q.options = [
        Option(order_index=0, text="Forrest Gump", is_correct=True),
        Option(order_index=1, text="Pulp Fiction", is_correct=False),
        Option(order_index=2, text="The Lion King", is_correct=False),
        Option(order_index=3, text="Speed", is_correct=False),
    ]
    quiz.questions = [q]
    session.add(quiz)
    await session.commit()

    fetched = await session.get(Quiz, quiz.id)
    assert fetched.title == "Movies"
    assert fetched.default_time_limit_s == 12
    assert fetched.default_points_max == 1000
    assert len(fetched.questions) == 1
    assert len(fetched.questions[0].options) == 4
    assert sum(o.is_correct for o in fetched.questions[0].options) == 1


async def test_deleting_quiz_cascades(session):
    quiz = Quiz(title="X")
    quiz.questions = [
        Question(
            order_index=0,
            text="Q",
            options=[Option(order_index=i, text=str(i), is_correct=(i == 0)) for i in range(4)],
        )
    ]
    session.add(quiz)
    await session.commit()
    await session.delete(quiz)
    await session.commit()

    from sqlalchemy import func, select

    count = await session.scalar(select(func.count()).select_from(Option))
    assert count == 0
