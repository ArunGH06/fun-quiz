import random
import time
from collections.abc import Callable

from app.game.entities import QuizData
from app.game.game import Game

_PIN_COUNT = 10_000


class NoFreePins(Exception):
    """Raised when every 4-digit PIN is in use."""


class GameManager:
    def __init__(
        self,
        clock: Callable[[], float] = time.monotonic,
        rng: random.Random | None = None,
    ) -> None:
        self._clock = clock
        self._rng = rng or random.Random()
        self._games: dict[str, Game] = {}

    def _mint_pin(self) -> str:
        if len(self._games) >= _PIN_COUNT:
            raise NoFreePins
        while True:
            pin = f"{self._rng.randint(0, 9999):04d}"
            if pin not in self._games:
                return pin

    def create_game(self, quiz: QuizData) -> Game:
        pin = self._mint_pin()
        game = Game(pin=pin, quiz=quiz, clock=self._clock)
        self._games[pin] = game
        return game

    def now(self) -> float:
        return self._clock()

    def get(self, pin: str) -> Game | None:
        return self._games.get(pin)

    def remove(self, pin: str) -> None:
        self._games.pop(pin, None)

    def active_pins(self) -> list[str]:
        return list(self._games.keys())
