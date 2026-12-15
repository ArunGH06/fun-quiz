"""Emoji reactions: the allowlist and rate limit.

This module is the AUTHORITY for which emoji a player may send. The payload is
echoed verbatim onto the shared host screen, so anything not in this tuple must
be rejected — otherwise a player can push arbitrary text (or a 10k-character
string) to a projector.

The frontend mirrors this list in `frontend/src/lib/reactions.ts`. Keep the two
in sync; this file wins.
"""

REACTION_EMOJIS: tuple[str, ...] = (
    # Order matters: the first six are what a player sees before scrolling.
    "😂",
    "🔥",
    "👏",
    "😮",
    "❤️",
    "🎉",
    "🤯",
    "💯",
    "🧠",
    "🤔",
    "😭",
    "😱",
    "🥳",
    "😎",
    "🙌",
    "👍",
    "🚀",
    "🍿",
)

# Minimum gap between one player's reactions. Stops a single player holding down
# an emoji and flooding the shared screen.
REACTION_COOLDOWN_S = 1.0
