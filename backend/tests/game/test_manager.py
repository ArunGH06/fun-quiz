import random

import pytest

from app.game.entities import OptionData, QuestionData, QuizData
from app.game.manager import GameManager, NoFreePins


def _quiz():
    return QuizData(
        title="T",
        questions=[
            QuestionData(
                text="Q0",
                options=[OptionData(f"o{j}", j == 0) for j in range(4)],
                time_limit_s=10,
                points_max=1000,
            )
        ],
    )


def test_create_game_mints_four_digit_pin():
    mgr = GameManager(rng=random.Random(42))
    game = mgr.create_game(_quiz())
    assert len(game.pin) == 4 and game.pin.isdigit()
    assert mgr.get(game.pin) is game


def test_pins_are_unique():
    mgr = GameManager(rng=random.Random(1))
    pins = {mgr.create_game(_quiz()).pin for _ in range(20)}
    assert len(pins) == 20


def test_get_unknown_pin_returns_none():
    assert GameManager().get("0000") is None


def test_remove_game():
    mgr = GameManager(rng=random.Random(7))
    game = mgr.create_game(_quiz())
    mgr.remove(game.pin)
    assert mgr.get(game.pin) is None


def test_active_pins():
    mgr = GameManager(rng=random.Random(3))
    a = mgr.create_game(_quiz())
    b = mgr.create_game(_quiz())
    assert set(mgr.active_pins()) == {a.pin, b.pin}


def test_public_api_reexports():
    import app.game as api

    for name in (
        "Game",
        "GameManager",
        "GamePhase",
        "InvalidTransition",
        "QuizData",
        "QuestionData",
        "OptionData",
        "Player",
        "PlayerAnswer",
        "compute_points",
    ):
        assert hasattr(api, name)


def test_running_out_of_pins_raises_instead_of_hanging(monkeypatch):
    monkeypatch.setattr("app.game.manager._PIN_COUNT", 2)
    mgr = GameManager()
    mgr.create_game(_quiz())
    mgr.create_game(_quiz())
    with pytest.raises(NoFreePins):
        mgr.create_game(_quiz())
