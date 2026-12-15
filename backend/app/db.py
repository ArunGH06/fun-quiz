from collections.abc import AsyncIterator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings


class Base(DeclarativeBase):
    pass


def _configure_sqlite(connection, _record) -> None:
    cursor = connection.cursor()
    # Off by default in SQLite, and the ON DELETE rules depend on it.
    cursor.execute("PRAGMA foreign_keys=ON")
    # Lets reads continue while a game's results are being saved.
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


def create_engine_and_factory(
    url: str,
) -> tuple[AsyncEngine, async_sessionmaker[AsyncSession]]:
    engine = create_async_engine(url, future=True)
    if engine.dialect.name == "sqlite":
        event.listen(engine.sync_engine, "connect", _configure_sqlite)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    return engine, factory


_engine, _factory = create_engine_and_factory(get_settings().database_url)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with _factory() as session:
        yield session


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    return _factory


async def dispose_engine() -> None:
    await _engine.dispose()
