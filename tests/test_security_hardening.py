"""HTTP-level hardening: headers, body size limit, no internals leaked. No database needed."""

from tests.http_client import HttpClient as Client

# The function's request body limit (supabase/functions/api/core/http.ts).
MAX_BODY_BYTES = 64 * 1024


def test_security_headers_on_success_and_error(client: Client) -> None:
    for resp in (client.get("/api/v1/health/live"), client.get("/api/v1/nope")):
        h = resp.headers
        assert h["x-content-type-options"] == "nosniff"
        assert h["x-frame-options"] == "DENY"
        assert h["referrer-policy"] == "no-referrer"
        assert h["cache-control"] == "no-store"
        assert "frame-ancestors 'none'" in h["content-security-policy"]
        assert "server" not in h


def test_oversized_body_is_rejected_before_parsing(client: Client) -> None:
    body = '{"email":"a@b.co","password":"' + "x" * (MAX_BODY_BYTES + 10) + '"}'
    resp = client.post("/api/v1/auth/login", content=body, headers={"Content-Type": "application/json"})
    assert resp.status_code == 413
    assert resp.json()["error"]["code"] == "payload_too_large"
    assert resp.headers["x-content-type-options"] == "nosniff"


def test_normal_sized_bodies_pass(client: Client) -> None:
    # Validation runs (422: token too short) — the limit didn't interfere. No database needed.
    resp = client.post("/api/v1/auth/refresh", json={"refresh_token": "short"})
    assert resp.status_code == 422
