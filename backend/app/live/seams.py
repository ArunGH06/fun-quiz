import asyncio
from collections.abc import Awaitable, Callable
from typing import Protocol


class Emitter(Protocol):
    async def emit(self, event: str, data: dict, room: str) -> None: ...


class Scheduler(Protocol):
    def schedule(self, key: str, delay_s: float, callback: Callable[[], Awaitable]) -> None: ...
    def cancel(self, key: str) -> None: ...


class AsyncioScheduler:
    """Real scheduler: one pending timer per key, backed by the running loop."""

    def __init__(self) -> None:
        self._handles: dict[str, asyncio.TimerHandle] = {}

    def schedule(self, key: str, delay_s: float, callback: Callable[[], Awaitable]) -> None:
        self.cancel(key)
        loop = asyncio.get_running_loop()

        def _fire() -> None:
            self._handles.pop(key, None)
            asyncio.create_task(callback())

        self._handles[key] = loop.call_later(max(0.0, delay_s), _fire)

    def cancel(self, key: str) -> None:
        handle = self._handles.pop(key, None)
        if handle is not None:
            handle.cancel()
