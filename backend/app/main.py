import asyncio
import socket
from contextlib import asynccontextmanager
from pathlib import Path

import socketio
from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.auth import announce_passcode, require_admin
from app.config import get_settings
from app.db import dispose_engine, get_session_factory
from app.live.sockets import sio
from app.migrate import upgrade_database
from app.routers import games, quizzes
from app.samples import seed_sample_quizzes

_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"


def _lan_ip() -> str:
    """Best-effort detection of this machine's LAN IP (the address a phone on
    the same network should use). Opens a throwaway UDP socket toward a public
    address so the OS picks the outbound interface — no packets are sent."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        return sock.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        sock.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await asyncio.to_thread(upgrade_database)
    async with get_session_factory()() as session:
        await seed_sample_quizzes(session, get_settings().seed_sample_quizzes)
    announce_passcode()
    yield
    await dispose_engine()


def _mount_frontend(app: FastAPI) -> None:
    """Serve the built frontend (frontend/dist) at `/` with an SPA fallback.

    A no-op when the frontend hasn't been built (pure API dev mode) so the
    app still boots without it.
    """
    if not _DIST.exists():
        return
    app.mount("/assets", StaticFiles(directory=_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    async def spa(full_path: str):
        # Registered API and socket routes are matched earlier by
        # FastAPI/Socket.IO; an UNMATCHED /api or /socket.io path is a real
        # 404 (don't mask it with the SPA), everything else is the SPA.
        if full_path.startswith(("api/", "socket.io")):
            raise HTTPException(status_code=404, detail="not found")
        # Resolve before checking: "..%2f" segments or a leading "/" would
        # otherwise let a request escape dist and read any file on the machine.
        candidate = (_DIST / full_path).resolve()
        if candidate.is_relative_to(_DIST) and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_DIST / "index.html")


def create_app() -> FastAPI:
    app = FastAPI(title="Fun Quiz", lifespan=lifespan)

    @app.get("/api/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/server-info")
    async def server_info() -> dict[str, str]:
        # The host/join screens use this LAN IP to build a QR that phones on
        # the same network can actually reach (not "localhost").
        host_ip = get_settings().host_ip
        if not host_ip and not Path("/.dockerenv").exists():
            host_ip = _lan_ip()  # inside a container this would be its private address
        return {"lan_ip": "" if host_ip == "127.0.0.1" else host_ip}

    @app.get("/api/admin/check", status_code=204, dependencies=[Depends(require_admin)])
    async def admin_check() -> None:
        """Lets the admin page validate a passcode before unlocking."""

    app.include_router(quizzes.router)
    app.include_router(games.router)
    _mount_frontend(app)
    return app


app = create_app()
asgi = socketio.ASGIApp(sio, other_asgi_app=app)
