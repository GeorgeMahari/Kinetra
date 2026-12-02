from tests.http_client import HttpClient as Client


def test_liveness_does_not_need_database(client: Client) -> None:
    resp = client.get("/api/v1/health/live")
    assert resp.status_code == 200
    assert resp.json() == {
        "status": "ok",
        "database": "not_checked",
        "version": "0.1.0",
    }


def test_unknown_route_uses_error_envelope(client: Client) -> None:
    resp = client.get("/api/v1/does-not-exist")
    assert resp.status_code == 404
    body = resp.json()
    assert body["error"]["code"] == "not_found"
    assert set(body["error"]) == {"code", "message", "details"}
