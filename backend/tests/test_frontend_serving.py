import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app import main


@pytest.fixture
async def site(tmp_path, monkeypatch):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("INDEX")
    (dist / "favicon.svg").write_text("ICON")
    (tmp_path / "secret.txt").write_text("SECRET")
    monkeypatch.setattr(main, "_DIST", dist.resolve())
    app = FastAPI()
    main._mount_frontend(app)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac, tmp_path


async def test_serves_files_and_falls_back_to_index(site):
    ac, _ = site
    assert (await ac.get("/favicon.svg")).text == "ICON"
    assert (await ac.get("/admin")).text == "INDEX"


async def test_cannot_read_files_outside_the_site(site):
    ac, root = site
    for path in ("/..%2fsecret.txt", "/%2e%2e/secret.txt", f"/{root}/secret.txt"):
        assert (await ac.get(path)).text == "INDEX", path
