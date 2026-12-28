"""Tests for Phase 5 Watchlist and Price Alerts APIs."""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app

TEST_JWT_SECRET = "test-supabase-jwt-secret-must-be-at-least-32-bytes"


def _override_settings() -> Settings:
    return Settings(app_env="test", supabase_jwt_secret=TEST_JWT_SECRET)


def _token_for(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user_id,
            "email": f"{user_id}@example.com",
            "role": "authenticated",
            "aud": "authenticated",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


def test_watchlist_crud_and_user_isolation() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)

    # Requires auth
    assert client.get("/api/watchlist").status_code == 401

    user_a = {"Authorization": f"Bearer {_token_for('wl-user-a')}"}
    user_b = {"Authorization": f"Bearer {_token_for('wl-user-b')}"}

    # Add item with target price
    add_res = client.post(
        "/api/watchlist",
        json={"product_id": "macbook-air-m3-16-512", "target_price_inr": 118000},
        headers=user_a,
    )
    assert add_res.status_code == 201
    assert add_res.json()["target_price_inr"] == 118000

    # Add second item
    client.post(
        "/api/watchlist",
        json={"product_id": "sony-wh1000xm5"},
        headers=user_a,
    )

    # List for User A (drops sorted first)
    list_a = client.get("/api/watchlist", headers=user_a)
    assert list_a.status_code == 200
    items_a = list_a.json()["items"]
    assert len(items_a) == 2

    # User B does not see User A's items
    list_b = client.get("/api/watchlist", headers=user_b)
    assert list_b.json()["total"] == 0

    # Update target price
    patch_res = client.patch(
        "/api/watchlist/sony-wh1000xm5",
        json={"target_price_inr": 22500},
        headers=user_a,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["target_price_inr"] == 22500

    # Delete item
    del_res = client.delete("/api/watchlist/sony-wh1000xm5", headers=user_a)
    assert del_res.status_code == 204
    assert client.get("/api/watchlist", headers=user_a).json()["total"] == 1

    app.dependency_overrides.clear()


def test_alerts_crud_and_user_isolation() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)

    assert client.get("/api/alerts").status_code == 401

    user_a = {"Authorization": f"Bearer {_token_for('alert-user-a')}"}
    user_b = {"Authorization": f"Bearer {_token_for('alert-user-b')}"}

    create_res = client.post(
        "/api/alerts",
        json={
            "product_id": "iphone-16-128",
            "target_price_inr": 69000,
            "notification_channel": "in_app",
        },
        headers=user_a,
    )
    assert create_res.status_code == 201
    alert_id = create_res.json()["id"]
    assert create_res.json()["target_price_inr"] == 69000
    assert create_res.json()["is_active"] is True

    # Edit alert
    edit_res = client.patch(
        f"/api/alerts/{alert_id}",
        json={"target_price_inr": 66000, "is_active": False},
        headers=user_a,
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["target_price_inr"] == 66000
    assert edit_res.json()["is_active"] is False

    # User B cannot edit or delete User A's alert
    assert (
        client.patch(
            f"/api/alerts/{alert_id}",
            json={"is_active": True},
            headers=user_b,
        ).status_code
        == 404
    )
    assert client.delete(f"/api/alerts/{alert_id}", headers=user_b).status_code == 404

    # User A deletes alert
    assert client.delete(f"/api/alerts/{alert_id}", headers=user_a).status_code == 204
    assert client.get("/api/alerts", headers=user_a).json()["total"] == 0

    app.dependency_overrides.clear()
