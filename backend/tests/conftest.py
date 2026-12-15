import asyncio
import os
import tempfile

# Must be set before app.config is first imported, so that tests never touch the
# developer's own database, passcode or .env. Export TEST_DATABASE_URL to run them
# against Postgres; everything in that database is dropped.
_tmp = tempfile.TemporaryDirectory()
os.environ["DATA_DIR"] = _tmp.name
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "")
os.environ["ADMIN_PASSCODE"] = "test-passcode"
# Tests that start the whole app expect an empty database; test_samples.py
# turns sample seeding on where it needs it.
os.environ["SEED_SAMPLE_QUIZZES"] = "false"

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_guard
from app.config import get_settings
from app.db import Base, create_engine_and_factory, get_session
from app.main import app
from app.migrate import upgrade_database

# Import models so Base.metadata is fully populated before drop_all.
# NOTE: `from app import models` (not `import app.models`) — the latter
# rebinds the local name `app` to the package, shadowing the FastAPI
# instance imported above via `from app.main import app`.
from app import models  # noqa: F401


ADMIN_HEADERS = {"X-Admin-Passcode": "test-passcode"}


@pytest.fixture(autouse=True)
def _reset_passcode_lockout():
    get_guard().reset()


@pytest.fixture
async def db_factory():
    engine, factory = create_engine_and_factory(get_settings().database_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    # Build the schema the way a real install does.
    await asyncio.to_thread(upgrade_database)
    yield factory
    await engine.dispose()


@pytest.fixture
async def session(db_factory) -> AsyncSession:
    async with db_factory() as s:
        yield s


@pytest.fixture
async def client(db_factory) -> AsyncClient:
    async def override_get_session():
        async with db_factory() as s:
            yield s

    app.dependency_overrides[get_session] = override_get_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        ac.headers.update(ADMIN_HEADERS)
        yield ac
    app.dependency_overrides.clear()
