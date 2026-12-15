import asyncio

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext

from app.config import Settings
from app.db import Base
from app.migrate import upgrade_database


async def test_migrations_produce_exactly_the_models_schema(session):
    def diff(sync_session):
        return compare_metadata(
            MigrationContext.configure(sync_session.connection()), Base.metadata
        )

    assert await session.run_sync(diff) == []


async def test_upgrading_an_up_to_date_database_is_harmless(db_factory):
    await asyncio.to_thread(upgrade_database)


def test_sqlite_in_the_data_dir_is_the_default(tmp_path):
    settings = Settings(_env_file=None, data_dir=tmp_path / "new", database_url="")
    assert settings.database_url == f"sqlite+aiosqlite:///{tmp_path.resolve()}/new/fun_quiz.db"
    assert (tmp_path / "new").is_dir()
