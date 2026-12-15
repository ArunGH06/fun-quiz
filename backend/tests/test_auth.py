import pytest

from app.auth import FAILURE_WINDOW_S, MAX_FAILURES, PasscodeGuard, resolve_passcode


@pytest.mark.parametrize(
    "method, path",
    [
        ("GET", "/api/quizzes"),
        ("GET", "/api/quizzes/1"),
        ("POST", "/api/quizzes"),
        ("PUT", "/api/quizzes/1"),
        ("DELETE", "/api/quizzes/1"),
        ("POST", "/api/games"),
        ("GET", "/api/admin/check"),
    ],
)
async def test_admin_routes_refuse_a_missing_or_wrong_passcode(client, method, path):
    del client.headers["X-Admin-Passcode"]
    assert (await client.request(method, path, json={})).status_code == 403
    wrong = {"X-Admin-Passcode": "nope"}
    assert (await client.request(method, path, json={}, headers=wrong)).status_code == 403


async def test_admin_check_accepts_the_right_passcode(client):
    assert (await client.get("/api/admin/check")).status_code == 204


async def test_repeated_wrong_passcodes_are_locked_out(client):
    wrong = {"X-Admin-Passcode": "nope"}
    for _ in range(MAX_FAILURES):
        await client.get("/api/admin/check", headers=wrong)
    assert (await client.get("/api/admin/check", headers=wrong)).status_code == 429


def test_lockout_is_per_client_and_expires():
    now = [0.0]
    guard = PasscodeGuard("secret", clock=lambda: now[0])
    for _ in range(MAX_FAILURES):
        assert guard.check("bad", "a") == "bad"
    assert guard.check("secret", "a") == "locked"
    assert guard.check("secret", "b") == "ok"
    now[0] += FAILURE_WINDOW_S
    assert guard.check("secret", "a") == "ok"


def test_guard_handles_non_string_and_unicode_input():
    guard = PasscodeGuard("pässword🎉")
    assert guard.check(None, "a") == "bad"
    assert guard.check("\ud800", "a") == "bad"
    assert guard.check("pässword🎉", "a") == "ok"


@pytest.mark.parametrize("configured", ["", "  ", "changeme"])
def test_insecure_passcode_is_replaced_by_a_stable_private_one(tmp_path, configured):
    path = tmp_path / "passcode"
    first, generated = resolve_passcode(configured, path)
    assert generated and len(first) == 8
    assert path.stat().st_mode & 0o777 == 0o600
    assert resolve_passcode(configured, path) == (first, True)


def test_chosen_passcode_is_kept(tmp_path):
    assert resolve_passcode("mine", tmp_path / "p") == ("mine", False)
    assert not (tmp_path / "p").exists()
