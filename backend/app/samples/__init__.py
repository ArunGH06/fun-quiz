"""Sample quizzes added once to a new database, so a first-time user can play right away.

Each *.json file here is one quiz, in the same shape the quiz API accepts
(POST /api/quizzes), so a new theme is just a new file. They are added in
file-name order.

They are added at most once per database: a marker in app_meta records that
it was done, so quizzes a user deletes stay deleted. A database that already
has quizzes (an existing install) never gets them.
"""

import logging
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import AppMeta, Quiz
from app.routers.quizzes import build_quiz
from app.schemas import QuizIn

logger = logging.getLogger("uvicorn.error")

SAMPLES_DIR = Path(__file__).resolve().parent
MARKER_KEY = "sample_quizzes_seeded"


def load_sample_quizzes() -> list[QuizIn]:
    return [
        QuizIn.model_validate_json(path.read_text(encoding="utf-8"))
        for path in sorted(SAMPLES_DIR.glob("*.json"))
    ]


async def seed_sample_quizzes(session: AsyncSession, enabled: bool = True) -> int:
    """Add the sample quizzes if this database has never had them. Returns how many."""
    if not enabled:
        return 0
    if await session.get(AppMeta, MARKER_KEY) is not None:
        return 0
    added = 0
    existing = await session.scalar(select(func.count()).select_from(Quiz))
    if not existing:
        for payload in load_sample_quizzes():
            session.add(build_quiz(payload))
            added += 1
    session.add(AppMeta(key=MARKER_KEY, value=str(added)))
    await session.commit()
    if added:
        logger.info("Added %d sample quizzes. Edit or delete them from /admin.", added)
    return added
