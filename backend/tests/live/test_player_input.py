import pytest

from app.live.player_input import clean_avatar, clean_name


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("  Ann   Lee ", "Ann Lee"),
        ("x" * 500, "x" * 20),
        ("a\x00b\nc", "ab c"),
        ("\ud800", "Player"),
        ("   ", "Player"),
        (None, "Player"),
        ({"a": 1}, "Player"),
        ("👩‍🚀 José", "👩‍🚀 José"),
    ],
)
def test_clean_name(raw, expected):
    assert clean_name(raw) == expected


def test_clean_avatar_keeps_only_short_plain_tokens():
    raw = {"top": "hat", "hairColor": "2c1b18", "x": '"><img>', "y": "a" * 41, "z": ["a"]}
    assert clean_avatar(raw) == {"top": "hat", "hairColor": "2c1b18"}
    assert clean_avatar("nope") == {}
    assert len(clean_avatar({f"k{i}": "v" for i in range(100)})) == 20
