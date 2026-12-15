"""Admin passcode: where it comes from, and the check every admin surface uses."""

import logging
import os
import secrets
import time
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import unquote

from fastapi import Header, HTTPException, Request

from app.config import get_settings

logger = logging.getLogger("uvicorn.error")

# Values published in this repo's docs, so never acceptable as a real passcode.
_INSECURE = {"", "changeme"}

MAX_FAILURES = 10
FAILURE_WINDOW_S = 60.0

CheckResult = Literal["ok", "bad", "locked"]


def resolve_passcode(configured: str, path: Path) -> tuple[str, bool]:
    """Return (passcode, was_generated).

    An unset or default passcode is replaced by a random one, kept in `path` so
    it survives restarts.
    """
    configured = configured.strip()
    if configured not in _INSECURE:
        return configured, False
    if path.exists():
        saved = path.read_text().strip()
        if saved:
            return saved, True
    generated = secrets.token_hex(4)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(generated + "\n")
    return generated, True


def _current_passcode() -> tuple[str, bool]:
    settings = get_settings()
    return resolve_passcode(settings.admin_passcode, settings.data_dir / "admin_passcode")


class PasscodeGuard:
    """Constant-time passcode check that locks out a client after repeated misses."""

    def __init__(self, passcode: str, clock: Callable[[], float] = time.monotonic) -> None:
        self._passcode = passcode.encode()
        self._clock = clock
        self._failures: dict[str, list[float]] = {}

    def reset(self) -> None:
        self._failures.clear()

    def check(self, candidate: object, client: str) -> CheckResult:
        now = self._clock()
        self._forget_old(now)
        if len(self._failures.get(client, ())) >= MAX_FAILURES:
            return "locked"
        given = candidate if isinstance(candidate, str) else ""
        if secrets.compare_digest(given.encode("utf-8", "replace"), self._passcode):
            self._failures.pop(client, None)
            return "ok"
        self._failures.setdefault(client, []).append(now)
        return "bad"

    def _forget_old(self, now: float) -> None:
        for client, times in list(self._failures.items()):
            recent = [t for t in times if now - t < FAILURE_WINDOW_S]
            if recent:
                self._failures[client] = recent
            else:
                del self._failures[client]


@lru_cache
def get_guard() -> PasscodeGuard:
    passcode, _ = _current_passcode()
    return PasscodeGuard(passcode)


def announce_passcode() -> None:
    """Print a generated passcode at startup; stay silent about a chosen one."""
    passcode, generated = _current_passcode()
    if generated:
        logger.warning(
            "ADMIN_PASSCODE is not set (or is the default). Using generated passcode: %s",
            passcode,
        )


async def require_admin(
    request: Request, x_admin_passcode: str = Header(default="")
) -> None:
    # Percent-encoded by the client because HTTP headers can't carry arbitrary
    # Unicode.
    client = request.client.host if request.client else "unknown"
    result = get_guard().check(unquote(x_admin_passcode), client)
    if result == "locked":
        raise HTTPException(status_code=429, detail="too many wrong passcodes, wait a minute")
    if result == "bad":
        raise HTTPException(status_code=403, detail="bad passcode")


if __name__ == "__main__":  # `python -m app.auth` shows the passcode in use
    print(_current_passcode()[0])
