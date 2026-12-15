"""Clean what a player sends when joining.

The browser limits these too, but anyone can talk to the socket directly, and
these values reach every screen and the results tables.
"""

import re
import unicodedata

MAX_NAME_LENGTH = 20
DEFAULT_NAME = "Player"
_MAX_AVATAR_FIELDS = 20
_AVATAR_TOKEN = re.compile(r"[A-Za-z0-9]{1,40}")


def clean_name(raw: object) -> str:
    if not isinstance(raw, str):
        return DEFAULT_NAME
    # Control characters and lone surrogates can't be stored in Postgres.
    # Joiners (category Cf) stay: emoji and several scripts need them.
    visible = "".join(
        " " if c.isspace() else c
        for c in raw[:1000]
        if c.isspace() or unicodedata.category(c) not in ("Cc", "Cs")
    )
    return " ".join(visible.split())[:MAX_NAME_LENGTH].strip() or DEFAULT_NAME


def clean_avatar(raw: object) -> dict[str, str]:
    if not isinstance(raw, dict):
        return {}
    valid = {
        k: v
        for k, v in raw.items()
        if isinstance(k, str)
        and isinstance(v, str)
        and _AVATAR_TOKEN.fullmatch(k)
        and _AVATAR_TOKEN.fullmatch(v)
    }
    return dict(list(valid.items())[:_MAX_AVATAR_FIELDS])
