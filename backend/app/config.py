from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(_BACKEND / ".env"), extra="ignore")

    # Holds the SQLite database and the generated passcode.
    data_dir: Path = _BACKEND / "data"
    # Empty means SQLite in data_dir.
    database_url: str = ""
    # Empty (or the old default "changeme") means: generate one, see app/auth.py.
    admin_passcode: str = ""
    # Address phones should use, when the app can't work it out (e.g. in Docker).
    host_ip: str = ""
    # Add the bundled sample quizzes the first time the app starts on a new database.
    seed_sample_quizzes: bool = True

    def model_post_init(self, _context) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        if not self.database_url:
            self.database_url = f"sqlite+aiosqlite:///{self.data_dir.resolve() / 'fun_quiz.db'}"


@lru_cache
def get_settings() -> Settings:
    return Settings()
