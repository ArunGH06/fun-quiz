import socketio

from app.auth import get_guard
from app.db import get_session_factory
from app.game import GameManager
from app.live.coordinator import GameCoordinator
from app.live.results import persist_results
from app.live.seams import AsyncioScheduler

sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")

_manager = GameManager()
_session_factory = get_session_factory()


class RealEmitter:
    def __init__(self, server: socketio.AsyncServer) -> None:
        self._sio = server

    async def emit(self, event: str, data: dict, room: str) -> None:
        await self._sio.emit(event, data, room=room)


async def _persist_via_session(game, quiz_id) -> None:
    async with _session_factory() as session:
        await persist_results(session, game, quiz_id)


coordinator = GameCoordinator(
    _manager, RealEmitter(sio), AsyncioScheduler(), persist=_persist_via_session
)


# player_id -> the socket that currently speaks for them. A dropped connection can
# take a minute to time out, long after the player is back on a new one, and that
# late disconnect must not mark them as gone.
_player_sids: dict[str, str] = {}

# Sockets that have already given the right passcode. They skip the lockout, so
# another person's bad guesses can't freeze a running game when everyone shares one
# address, as they do behind Docker.
_admin_sids: set[str] = set()


def _payload(data) -> dict:
    return data if isinstance(data, dict) else {}


def _pin(data: dict) -> str:
    pin = data.get("pin")
    return pin if isinstance(pin, str) else ""


def _client(sid: str) -> str:
    scope = (sio.get_environ(sid) or {}).get("asgi.scope", {})
    client = scope.get("client")
    return client[0] if client else "unknown"


async def _authorised(sid: str, data: dict) -> bool:
    if sid in _admin_sids:
        return True
    result = get_guard().check(data.get("passcode"), _client(sid))
    if result == "ok":
        _admin_sids.add(sid)
        return True
    message = "bad passcode" if result == "bad" else "too many wrong passcodes, wait a minute"
    await sio.emit("error", {"code": "forbidden", "message": message}, room=sid)
    return False


@sio.event
async def connect(sid, environ, auth):
    return True


@sio.on("player:join")
async def player_join(sid, data):
    data = _payload(data)
    pin = _pin(data)
    ident = await coordinator.join(pin, data.get("name"), data.get("avatar_config"))
    if ident is None:
        await sio.emit("error", {"code": "no_game", "message": "game not found"}, room=sid)
        return {"ok": False}
    _player_sids[ident["player_id"]] = sid
    await sio.enter_room(sid, pin)
    await sio.enter_room(sid, f"{pin}:players")
    await sio.enter_room(sid, f"player:{ident['player_id']}")
    await sio.save_session(sid, {"pin": pin, "player_id": ident["player_id"], "role": "player"})
    game = _manager_snapshot(pin, ident["player_id"])
    if game is not None:
        await sio.emit("game:state", game, room=sid)
    return {"ok": True, **ident}


@sio.on("player:rejoin")
async def player_rejoin(sid, data):
    data = _payload(data)
    pin = _pin(data)
    player_id = await coordinator.rejoin(pin, data.get("rejoin_token", ""))
    if player_id is None:
        await sio.emit("error", {"code": "rejoin_failed", "message": "cannot rejoin"}, room=sid)
        return {"ok": False}
    _player_sids[player_id] = sid
    await sio.enter_room(sid, pin)
    await sio.enter_room(sid, f"{pin}:players")
    await sio.enter_room(sid, f"player:{player_id}")
    await sio.save_session(sid, {"pin": pin, "player_id": player_id, "role": "player"})
    snap = _manager_snapshot(pin, player_id)
    if snap is not None:
        await sio.emit("game:state", snap, room=sid)
    return {"ok": True, "player_id": player_id}


@sio.on("player:answer")
async def player_answer(sid, data):
    session = await sio.get_session(sid)
    pin = session.get("pin")
    player_id = session.get("player_id")
    if not pin or not player_id:
        return {"accepted": False}
    option_index = _payload(data).get("option_index")
    if type(option_index) is not int:
        return {"accepted": False}
    accepted = await coordinator.submit_answer(pin, player_id, option_index)
    return {"accepted": accepted}


@sio.on("player:reaction")
async def player_reaction(sid, data):
    session = await sio.get_session(sid)
    pin = session.get("pin")
    player_id = session.get("player_id")
    if not pin or not player_id:
        return {"accepted": False}
    accepted = await coordinator.send_reaction(pin, player_id, str(_payload(data).get("emoji", "")))
    return {"accepted": accepted}


@sio.on("host:register")
async def host_register(sid, data):
    data = _payload(data)
    pin = _pin(data)
    await sio.enter_room(sid, pin)
    await sio.enter_room(sid, f"{pin}:host")
    await sio.save_session(sid, {"pin": pin, "role": "host"})
    snap = _manager_snapshot(pin, None)
    if snap is not None:
        await sio.emit("game:state", snap, room=sid)
    return {"ok": True}


@sio.on("admin:register")
async def admin_register(sid, data):
    data = _payload(data)
    if not await _authorised(sid, data):
        return {"ok": False}
    pin = _pin(data)
    if _manager.get(pin) is None:
        return {"ok": False, "reason": "no_game"}
    await sio.enter_room(sid, pin)
    await sio.enter_room(sid, f"{pin}:admin")
    await sio.save_session(sid, {"pin": pin, "role": "admin"})
    snap = _manager_snapshot(pin, None)
    if snap is not None:
        await sio.emit("game:state", snap, room=sid)
    return {"ok": True}


def _admin_action(method):
    async def handler(sid, data):
        data = _payload(data)
        if not await _authorised(sid, data):
            return {"ok": False}
        await method(_pin(data))
        return {"ok": True}

    return handler


sio.on("admin:start", _admin_action(lambda pin: coordinator.start(pin)))
sio.on("admin:reveal", _admin_action(lambda pin: coordinator.reveal(pin)))
sio.on("admin:leaderboard", _admin_action(lambda pin: coordinator.show_leaderboard(pin)))
sio.on("admin:next", _admin_action(lambda pin: coordinator.next(pin)))
sio.on("admin:end", _admin_action(lambda pin: coordinator.end(pin)))


@sio.event
async def disconnect(sid):
    _admin_sids.discard(sid)
    try:
        session = await sio.get_session(sid)
    except KeyError:
        return
    if session.get("role") == "player" and "player_id" in session:
        player_id = session["player_id"]
        if _player_sids.get(player_id) != sid:
            return  # they already reconnected on a newer socket
        del _player_sids[player_id]
        await coordinator.disconnect(session["pin"], player_id)


def _manager_snapshot(pin, player_id):
    game = _manager.get(pin)
    return game.snapshot(player_id) if game is not None else None
