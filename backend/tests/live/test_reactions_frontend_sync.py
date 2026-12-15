"""Guards the one cross-language coupling in the reactions feature.

The server rejects any emoji outside REACTION_EMOJIS, so a button the frontend
offers but the backend doesn't know about is a dead button that silently does
nothing. Emoji also carry invisible variation selectors — ❤️ is U+2764 followed
by U+FE0F — so drift here is impossible to catch by eye in a review.

This check lives on the backend because Vite sandboxes file reads outside the
frontend project root.
"""

import re
from pathlib import Path

from app.live.reactions import REACTION_EMOJIS

FRONTEND_LIST = Path(__file__).parents[3] / "frontend" / "src" / "lib" / "reactions.ts"

# Matches `{ emoji: "\u{1F602}", ...` including multi-codepoint escapes.
_ENTRY = re.compile(r'emoji:\s*"((?:\\u\{[0-9A-Fa-f]+\})+)"')
_CODEPOINT = re.compile(r"\\u\{([0-9A-Fa-f]+)\}")


def _decode(escaped: str) -> str:
    return "".join(chr(int(h, 16)) for h in _CODEPOINT.findall(escaped))


def _frontend_emojis() -> list[str]:
    source = FRONTEND_LIST.read_text(encoding="utf-8")
    return [_decode(m.group(1)) for m in _ENTRY.finditer(source)]


def test_frontend_list_is_findable():
    """If the regex stops matching, the comparison below must not silently pass."""
    assert FRONTEND_LIST.exists(), f"missing {FRONTEND_LIST}"
    assert len(_frontend_emojis()) == len(REACTION_EMOJIS)


def test_frontend_and_backend_allowlists_are_identical():
    assert _frontend_emojis() == list(REACTION_EMOJIS)


def test_allowlist_has_no_duplicates():
    assert len(set(REACTION_EMOJIS)) == len(REACTION_EMOJIS)
