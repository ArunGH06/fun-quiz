import asyncio
import contextlib

import pytest
import socketio
import uvicorn
from httpx import ASGITransport, AsyncClient

from app.auth import MAX_FAILURES
from app.db import dispose_engine
from app.live.reactions import REACTION_EMOJIS
from app.main import app, asgi
from tests.conftest import ADMIN_HEADERS


@contextlib.asynccontextmanager
async def running_server():
    config = uvicorn.Config(asgi, host="127.0.0.1", port=8111, log_level="warning")
    server = uvicorn.Server(config)
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.05)
    try:
        yield "http://127.0.0.1:8111"
    finally:
        server.should_exit = True
        await task


async def _make_quiz() -> int:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", headers=ADMIN_HEADERS) as ac:
        payload = {
            "title": "Smoke",
            "questions": [
                {
                    "text": "2+2?",
                    "options": [
                        {"text": "4", "is_correct": True},
                        {"text": "3", "is_correct": False},
                        {"text": "5", "is_correct": False},
                        {"text": "22", "is_correct": False},
                    ],
                }
            ],
        }
        r = await ac.post("/api/quizzes", json=payload)
        return r.json()["id"]


@pytest.fixture
async def quiz_id(db_factory):
    """A quiz in the same (temporary) database the running app uses."""
    yield await _make_quiz()
    await dispose_engine()


async def _create_game(quiz_id: int) -> str:
    transport = ASGITransport(app=app)
    async with AsyncClient(
        transport=transport, base_url="http://test", headers=ADMIN_HEADERS
    ) as ac:
        return (await ac.post("/api/games", json={"quiz_id": quiz_id})).json()["pin"]


@pytest.mark.timeout(30)
async def test_socket_end_to_end(quiz_id):
    passcode = ADMIN_HEADERS["X-Admin-Passcode"]
    async with running_server() as base:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test", headers=ADMIN_HEADERS) as ac:
            pin = (
                await ac.post("/api/games", json={"quiz_id": quiz_id})
            ).json()["pin"]

        player = socketio.AsyncClient()
        states: list[dict] = []

        @player.on("game:state")
        def _s(data):
            states.append(data)

        await player.connect(base, socketio_path="socket.io")
        ident = await player.call("player:join", {"pin": pin, "name": "Ann", "avatar_config": {}})
        assert ident["ok"] is True

        admin = socketio.AsyncClient()
        await admin.connect(base, socketio_path="socket.io")
        await admin.call("admin:register", {"pin": pin, "passcode": passcode})
        await admin.call("admin:start", {"pin": pin, "passcode": passcode})
        await asyncio.sleep(0.2)
        ack = await player.call("player:answer", {"option_index": 0})
        assert ack["accepted"] is True
        await asyncio.sleep(0.3)

        phases = [s["phase"] for s in states]
        assert "question_active" in phases
        assert "question_reveal" in phases  # all-answered triggered reveal

        await player.disconnect()
        await admin.disconnect()


@pytest.mark.timeout(30)
async def test_reaction_reaches_the_host_screen_only(quiz_id):
    passcode = ADMIN_HEADERS["X-Admin-Passcode"]
    async with running_server() as base:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test", headers=ADMIN_HEADERS) as ac:
            pin = (
                await ac.post("/api/games", json={"quiz_id": quiz_id})
            ).json()["pin"]

        host = socketio.AsyncClient()
        host_reactions: list[dict] = []

        @host.on("reaction:new")
        def _hr(data):
            host_reactions.append(data)

        await host.connect(base, socketio_path="socket.io")
        await host.call("host:register", {"pin": pin})

        player = socketio.AsyncClient()
        player_reactions: list[dict] = []

        @player.on("reaction:new")
        def _pr(data):
            player_reactions.append(data)

        await player.connect(base, socketio_path="socket.io")
        await player.call(
            "player:join", {"pin": pin, "name": "Ann", "avatar_config": {"top": "hat"}}
        )

        ack = await player.call("player:reaction", {"emoji": REACTION_EMOJIS[0]})
        assert ack["accepted"] is True
        await asyncio.sleep(0.2)

        assert len(host_reactions) == 1
        assert host_reactions[0]["name"] == "Ann"
        assert host_reactions[0]["emoji"] == REACTION_EMOJIS[0]
        assert host_reactions[0]["avatar_config"] == {"top": "hat"}
        # Host screen only — the player who reacted must not receive it back.
        assert player_reactions == []

        # Still inside the 1s cooldown.
        again = await player.call("player:reaction", {"emoji": REACTION_EMOJIS[1]})
        assert again["accepted"] is False

        rejected = await player.call("player:reaction", {"emoji": "not-an-emoji"})
        assert rejected["accepted"] is False

        await asyncio.sleep(0.1)
        assert len(host_reactions) == 1

        await player.disconnect()
        await host.disconnect()


@pytest.mark.timeout(30)
async def test_late_disconnect_of_old_socket_does_not_drop_a_rejoined_player(quiz_id):
    passcode = ADMIN_HEADERS["X-Admin-Passcode"]
    async with running_server() as base:
        pin = await _create_game(quiz_id)
        old, new, admin = (socketio.AsyncClient() for _ in range(3))
        phases: list[str] = []
        admin.on("game:state", lambda s: phases.append(s["phase"]))
        for c in (old, new, admin):
            await c.connect(base, socketio_path="socket.io")

        ann = await old.call("player:join", {"pin": pin, "name": "Ann"})
        bob = socketio.AsyncClient()
        await bob.connect(base, socketio_path="socket.io")
        await bob.call("player:join", {"pin": pin, "name": "Bob"})
        await admin.call("admin:register", {"pin": pin, "passcode": passcode})

        rejoined = await new.call(
            "player:rejoin", {"pin": pin, "rejoin_token": ann["rejoin_token"]}
        )
        assert rejoined["ok"] is True
        await old.disconnect()
        await asyncio.sleep(0.2)

        await admin.call("admin:start", {"pin": pin, "passcode": passcode})
        await bob.call("player:answer", {"option_index": 0})
        await asyncio.sleep(0.2)
        # Ann is still playing, so Bob's answer alone must not end the question.
        assert phases[-1] == "question_active"
        assert (await new.call("player:answer", {"option_index": 0}))["accepted"] is True
        await asyncio.sleep(0.2)
        assert phases[-1] == "question_reveal"

        for c in (new, bob, admin):
            await c.disconnect()


@pytest.mark.timeout(30)
async def test_malformed_and_unauthorised_messages_are_refused(quiz_id):
    async with running_server() as base:
        pin = await _create_game(quiz_id)
        c = socketio.AsyncClient()
        await c.connect(base, socketio_path="socket.io")
        assert (await c.call("player:join", "nonsense"))["ok"] is False
        assert (await c.call("player:join", {"pin": ["x"]}))["ok"] is False
        assert (await c.call("admin:start", {"pin": pin, "passcode": "wrong"}))["ok"] is False
        assert (await c.call("player:join", {"pin": pin, "name": None}))["ok"] is True
        assert (await c.call("player:answer", {"option_index": None}))["accepted"] is False
        admin = ADMIN_HEADERS["X-Admin-Passcode"]
        gone = await c.call("admin:register", {"pin": "nope", "passcode": admin})
        assert gone == {"ok": False, "reason": "no_game"}
        await c.disconnect()


@pytest.mark.timeout(30)
async def test_verified_admin_is_not_locked_out_by_someone_elses_guesses(quiz_id):
    passcode = ADMIN_HEADERS["X-Admin-Passcode"]
    async with running_server() as base:
        pin = await _create_game(quiz_id)
        admin, guesser = socketio.AsyncClient(), socketio.AsyncClient()
        await admin.connect(base, socketio_path="socket.io")
        await guesser.connect(base, socketio_path="socket.io")
        await admin.call("admin:register", {"pin": pin, "passcode": passcode})
        for _ in range(MAX_FAILURES):
            await guesser.call("admin:start", {"pin": pin, "passcode": "guess"})
        late = await guesser.call("admin:start", {"pin": pin, "passcode": passcode})
        assert late["ok"] is False  # locked out
        assert (await admin.call("admin:start", {"pin": pin, "passcode": passcode}))["ok"] is True
        await admin.disconnect()
        await guesser.disconnect()
