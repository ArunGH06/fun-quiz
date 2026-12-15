from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth import require_admin
from app.db import get_session
from app.models import Option, Question, Quiz
from app.schemas import QuizIn, QuizOut, QuizSummary

# Every route is admin-only, reads included: a quiz carries its correct answers.
router = APIRouter(
    prefix="/api/quizzes", tags=["quizzes"], dependencies=[Depends(require_admin)]
)


def _build_quiz(payload: QuizIn) -> Quiz:
    quiz = Quiz(
        title=payload.title,
        description=payload.description,
        default_time_limit_s=payload.default_time_limit_s,
        default_points_max=payload.default_points_max,
    )
    quiz.questions = [
        Question(
            order_index=qi,
            text=q.text,
            time_limit_s=q.time_limit_s,
            points_max=q.points_max,
            options=[
                Option(order_index=oi, text=o.text, is_correct=o.is_correct)
                for oi, o in enumerate(q.options)
            ],
        )
        for qi, q in enumerate(payload.questions)
    ]
    return quiz


async def _load_full(session: AsyncSession, quiz_id: int) -> Quiz | None:
    stmt = (
        select(Quiz)
        .where(Quiz.id == quiz_id)
        .options(selectinload(Quiz.questions).selectinload(Question.options))
    )
    return await session.scalar(stmt)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=QuizOut)
async def create_quiz(payload: QuizIn, session: AsyncSession = Depends(get_session)):
    quiz = _build_quiz(payload)
    session.add(quiz)
    await session.commit()
    return await _load_full(session, quiz.id)


@router.get("", response_model=list[QuizSummary])
async def list_quizzes(session: AsyncSession = Depends(get_session)):
    stmt = (
        select(
            Quiz.id,
            Quiz.title,
            Quiz.description,
            func.count(Question.id).label("question_count"),
        )
        .outerjoin(Question, Question.quiz_id == Quiz.id)
        .group_by(Quiz.id)
        .order_by(Quiz.id)
    )
    rows = await session.execute(stmt)
    return [
        QuizSummary(id=r.id, title=r.title, description=r.description, question_count=r.question_count)
        for r in rows
    ]


@router.get("/{quiz_id}", response_model=QuizOut)
async def get_quiz(quiz_id: int, session: AsyncSession = Depends(get_session)):
    quiz = await _load_full(session, quiz_id)
    if quiz is None:
        raise HTTPException(status_code=404, detail="quiz not found")
    return quiz


@router.put("/{quiz_id}", response_model=QuizOut)
async def update_quiz(
    quiz_id: int, payload: QuizIn, session: AsyncSession = Depends(get_session)
):
    quiz = await _load_full(session, quiz_id)
    if quiz is None:
        raise HTTPException(status_code=404, detail="quiz not found")
    quiz.title = payload.title
    quiz.description = payload.description
    quiz.default_time_limit_s = payload.default_time_limit_s
    quiz.default_points_max = payload.default_points_max
    # Replace questions wholesale (cascade delete-orphan removes the old ones).
    # _build_quiz parents the new Question/Option objects under a transient
    # Quiz; detach them from it before re-parenting onto the persistent
    # `quiz`, otherwise SQLAlchemy's save-update cascade can still reach the
    # transient Quiz through the stale back-populated `Question.quiz` link
    # and insert it as a bogus extra row.
    rebuilt = _build_quiz(payload)
    new_questions = list(rebuilt.questions)
    for question in new_questions:
        question.quiz = None
    quiz.questions = new_questions
    await session.commit()
    return await _load_full(session, quiz.id)


@router.delete("/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_quiz(quiz_id: int, session: AsyncSession = Depends(get_session)):
    quiz = await session.get(Quiz, quiz_id)
    if quiz is None:
        raise HTTPException(status_code=404, detail="quiz not found")
    await session.delete(quiz)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
