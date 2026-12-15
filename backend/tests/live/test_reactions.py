from app.game import GameManager, OptionData, QuestionData, QuizData
from app.live.coordinator import GameCoordinator
from app.live.reactions import REACTION_COOLDOWN_S, REACTION_EMOJIS

EMOJI = REACTION_EMOJIS[0]
OTHER_EMOJI = REACTION_EMOJIS[1]


class FakeEmitter:
    def __init__(self):
        self.events: list[tuple[str, dict, str]] = []

    async def emit(self, event, data, room):
        self.events.append((event, data, room))

    def named(self, event):
        return [(d, r) for (e, d, r) in self.events if e == event]

    def reset(self):
        self.events.clear()


class FakeScheduler:
    def __init__(self):
        self.scheduled = {}

    def schedule(self, key, delay_s, callback):
        self.scheduled[key] = (delay_s, callback)

    def cancel(self, key):
        self.scheduled.pop(key, None)


class Clock:
    def __init__(self, t=100.0):
        self.t = t

    def __call__(self):
        return self.t

    def advance(self, seconds):
        self.t += seconds


def _quiz(n=1):
    return QuizData(
        title="T",
        questions=[
            QuestionData(
                text=f"Q{i}",
                options=[OptionData(f"q{i}o{j}", j == 1) for j in range(4)],
                time_limit_s=10,
                points_max=1000,
            )
            for i in range(n)
        ],
    )


def _setup(n=1):
    clock = Clock()
    mgr = GameManager(clock=clock)
    game = mgr.create_game(_quiz(n))
    emitter = FakeEmitter()
    coord = GameCoordinator(mgr, emitter, FakeScheduler())
    return coord, game, emitter, clock


async def _one_player(coord, game, emitter, name="Ann"):
    ident = await coord.join(game.pin, name, {"top": "hat"})
    emitter.reset()  # drop the join broadcast so assertions see only reactions
    return ident["player_id"]


async def test_accepted_reaction_emits_to_host_room_with_player_identity():
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)

    assert await coord.send_reaction(game.pin, pid, EMOJI) is True

    emitted = emitter.named("reaction:new")
    assert len(emitted) == 1
    data, room = emitted[0]
    assert room == f"{game.pin}:host"
    assert data == {
        "player_id": pid,
        "name": "Ann",
        "avatar_config": {"top": "hat"},
        "emoji": EMOJI,
    }


async def test_reaction_never_emits_game_state():
    """Regression guard: a game:state broadcast resets every client's countdown."""
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)
    await coord.start(game.pin)
    emitter.reset()

    await coord.send_reaction(game.pin, pid, EMOJI)

    assert emitter.named("game:state") == []


async def test_reaction_not_broadcast_to_players_or_admin():
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)

    await coord.send_reaction(game.pin, pid, EMOJI)

    rooms = {room for _, room in emitter.named("reaction:new")}
    assert rooms == {f"{game.pin}:host"}


async def test_second_reaction_within_cooldown_is_rejected():
    coord, game, emitter, clock = _setup()
    pid = await _one_player(coord, game, emitter)

    assert await coord.send_reaction(game.pin, pid, EMOJI) is True
    clock.advance(REACTION_COOLDOWN_S / 2)
    assert await coord.send_reaction(game.pin, pid, OTHER_EMOJI) is False

    assert len(emitter.named("reaction:new")) == 1


async def test_reaction_accepted_once_cooldown_elapses():
    coord, game, emitter, clock = _setup()
    pid = await _one_player(coord, game, emitter)

    await coord.send_reaction(game.pin, pid, EMOJI)
    clock.advance(REACTION_COOLDOWN_S)
    assert await coord.send_reaction(game.pin, pid, EMOJI) is True

    assert len(emitter.named("reaction:new")) == 2


async def test_cooldown_is_per_player():
    coord, game, emitter, _ = _setup()
    a = await coord.join(game.pin, "A", {})
    b = await coord.join(game.pin, "B", {})
    emitter.reset()

    assert await coord.send_reaction(game.pin, a["player_id"], EMOJI) is True
    # B is a different player, so A's cooldown must not block them.
    assert await coord.send_reaction(game.pin, b["player_id"], EMOJI) is True


async def test_emoji_outside_allowlist_is_rejected():
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)

    assert await coord.send_reaction(game.pin, pid, "\U0001f4a9") is False
    assert emitter.named("reaction:new") == []


async def test_arbitrary_text_is_rejected():
    """The payload is echoed onto a shared screen; only the allowlist may pass."""
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)

    assert await coord.send_reaction(game.pin, pid, "x" * 5000) is False
    assert await coord.send_reaction(game.pin, pid, "") is False
    assert emitter.named("reaction:new") == []


async def test_unknown_player_is_rejected():
    coord, game, emitter, _ = _setup()
    await _one_player(coord, game, emitter)

    assert await coord.send_reaction(game.pin, "not-a-player", EMOJI) is False
    assert emitter.named("reaction:new") == []


async def test_unknown_pin_is_rejected():
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)

    assert await coord.send_reaction("0000", pid, EMOJI) is False
    assert emitter.named("reaction:new") == []


async def test_reaction_rejected_after_game_ended():
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)
    await coord.end(game.pin)
    emitter.reset()

    assert await coord.send_reaction(game.pin, pid, EMOJI) is False
    assert emitter.named("reaction:new") == []


async def test_reaction_allowed_in_lobby_and_every_live_phase():
    coord, game, emitter, clock = _setup()
    pid = await _one_player(coord, game, emitter)

    # lobby
    assert await coord.send_reaction(game.pin, pid, EMOJI) is True
    await coord.start(game.pin)
    clock.advance(REACTION_COOLDOWN_S)
    assert await coord.send_reaction(game.pin, pid, EMOJI) is True
    await coord.reveal(game.pin)
    clock.advance(REACTION_COOLDOWN_S)
    assert await coord.send_reaction(game.pin, pid, EMOJI) is True
    await coord.show_leaderboard(game.pin)
    clock.advance(REACTION_COOLDOWN_S)
    assert await coord.send_reaction(game.pin, pid, EMOJI) is True
    await coord.next(game.pin)  # single-question quiz -> final podium
    clock.advance(REACTION_COOLDOWN_S)
    assert await coord.send_reaction(game.pin, pid, EMOJI) is True


async def test_ending_a_game_clears_its_cooldown_state():
    coord, game, emitter, _ = _setup()
    pid = await _one_player(coord, game, emitter)
    await coord.send_reaction(game.pin, pid, EMOJI)

    await coord.end(game.pin)

    assert pid not in coord._last_reaction_at
