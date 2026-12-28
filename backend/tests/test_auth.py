"""Tests for Supabase JWT verification and protected FastAPI routes."""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app

TEST_JWT_SECRET = "test-supabase-jwt-secret-must-be-at-least-32-bytes"


def _override_settings() -> Settings:
    return Settings(
        app_env="test",
        supabase_url="https://demo.supabase.co",
        supabase_jwt_secret=TEST_JWT_SECRET,
        supabase_service_role_key="super-secret-service-role-key",
    )


def _make_token(
    *,
    sub: str = "user-123",
    email: str = "mitra@example.com",
    aud: str = "authenticated",
    exp_delta_minutes: int = 15,
    secret: str = TEST_JWT_SECRET,
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": sub,
        "email": email,
        "role": "authenticated",
        "aud": aud,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=exp_delta_minutes)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def test_auth_me_requires_bearer_token() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)
    res = client.get("/api/v1/auth/me")
    app.dependency_overrides.clear()

    assert res.status_code == 401


def test_auth_me_accepts_valid_supabase_token() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)
    token = _make_token()
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    app.dependency_overrides.clear()

    assert res.status_code == 200
    data = res.json()
    assert data["id"] == "user-123"
    assert data["email"] == "mitra@example.com"
    assert data["verified"] is True
    assert "super-secret-service-role-key" not in res.text


def test_auth_me_rejects_expired_token() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)
    token = _make_token(exp_delta_minutes=-5)
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    app.dependency_overrides.clear()

    assert res.status_code == 401
    assert "expired" in res.json()["detail"].lower()


def test_auth_me_rejects_wrong_audience() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)
    token = _make_token(aud="wrong-audience")
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    app.dependency_overrides.clear()

    assert res.status_code == 401


def test_auth_me_rejects_invalid_signature() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)
    mismatch_key = "unit-test-mismatch-hmac-" + ("x" * 16)
    token = _make_token(secret=mismatch_key)
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    app.dependency_overrides.clear()

    assert res.status_code == 401
