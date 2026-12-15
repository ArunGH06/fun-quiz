from app.config import get_settings


async def test_health_returns_ok(client):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


async def test_server_info_prefers_the_configured_address(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "host_ip", "192.168.1.20")
    assert (await client.get("/api/server-info")).json() == {"lan_ip": "192.168.1.20"}
