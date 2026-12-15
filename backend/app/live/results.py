from sqlalchemy import func
from sqlalchemy.ext.asyncio import AsyncSession

from app.game import Game as GameEngine
from app.models import Game as GameRow
from app.models import GameAnswer, GamePlayer


async def persist_results(
    session: AsyncSession, game: GameEngine, quiz_id: int | None
) -> int:
    """Persist a finished game's final standings and per-player answers."""
    ranks = {row["player_id"]: row["rank"] for row in game.leaderboard()}
    row = GameRow(
        quiz_id=quiz_id,
        pin=game.pin,
        status="ended",
        ended_at=func.now(),
    )
    row.players = []
    for player in game.players.values():
        gp = GamePlayer(
            name=player.name,
            avatar_config=player.avatar_config,
            final_score=player.total_score,
            final_rank=ranks.get(player.player_id, 0),
        )
        gp.answers = [
            GameAnswer(
                question_index=a.question_index,
                option_index=a.option_index,
                is_correct=a.is_correct,
                response_ms=a.response_ms,
                points_awarded=a.points_awarded,
            )
            for a in player.answers.values()
        ]
        row.players.append(gp)
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row.id
