from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth import require_admin
from app.db import get_session
from app.game import NoFreePins
from app.live.quiz_loader import build_quiz_data
from app.live.sockets import coordinator
from app.models import Question, Quiz

router = APIRouter(prefix="/api/games", tags=["games"], dependencies=[Depends(require_admin)])


class CreateGameIn(BaseModel):
    quiz_id: int


class CreateGameOut(BaseModel):
    pin: str


@router.post("", response_model=CreateGameOut)
async def create_game(payload: CreateGameIn, session: AsyncSession = Depends(get_session)):
    quiz = await session.scalar(
        select(Quiz)
        .where(Quiz.id == payload.quiz_id)
        .options(selectinload(Quiz.questions).selectinload(Question.options))
    )
    if quiz is None:
        raise HTTPException(status_code=404, detail="quiz not found")
    try:
        # Shuffle option order per game so the correct answer isn't always A.
        data = build_quiz_data(quiz, shuffle_options=True)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    try:
        game = coordinator.create_game(data, quiz.id)
    except NoFreePins as exc:
        raise HTTPException(status_code=503, detail="too many games are running") from exc
    return CreateGameOut(pin=game.pin)
