"""Bring the database up to date. Runs at startup so there is no setup step."""

from pathlib import Path

from alembic import command
from alembic.config import Config

_BACKEND = Path(__file__).resolve().parent.parent


def upgrade_database() -> None:
    """Blocking, and starts its own event loop: call it from a worker thread."""
    config = Config(str(_BACKEND / "alembic.ini"))
    config.set_main_option("script_location", str(_BACKEND / "app" / "migrations"))
    command.upgrade(config, "head")
