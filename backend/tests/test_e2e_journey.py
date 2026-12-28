"""End-to-end consumer journey test across Phases 1-7."""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app

TEST_JWT_SECRET = "test-supabase-jwt-secret-must-be-at-least-32-bytes"


def _settings() -> Settings:
    return Settings(app_env="test", supabase_jwt_secret=TEST_JWT_SECRET)


def _token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user_id,
            "email": f"{user_id}@molmitra.in",
            "role": "authenticated",
            "aud": "authenticated",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


def test_complete_end_to_end_consumer_journey() -> None:
    app.dependency_overrides[get_settings] = _settings
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('e2e-user-1')}"}

    # 1. System health
    assert client.get("/health").json()["status"] == "ok"

    # 2. Search products
    search_res = client.get("/api/products", params={"q": "MacBook", "sort": "price_asc"})
    assert search_res.status_code == 200
    items = search_res.json()["items"]
    assert len(items) >= 1
    product_id = items[0]["id"]

    # 3. Inspect product details, prices, 30d history, and price intelligence
    assert client.get(f"/api/products/{product_id}").status_code == 200
    assert client.get(f"/api/products/{product_id}/prices").status_code == 200
    hist = client.get(f"/api/products/{product_id}/history", params={"period": "30d"}).json()
    assert len(hist["points"]) == 30
    intel = client.get(f"/api/products/{product_id}/intelligence").json()
    assert intel["verdict"]["label"] in {
        "Great price",
        "Good price",
        "Average price",
        "Relatively expensive",
        "Not enough data",
    }

    # 4. Add to watchlist
    wl_res = client.post(
        "/api/watchlist",
        json={"product_id": product_id, "target_price_inr": 95000},
        headers=headers,
    )
    assert wl_res.status_code == 201

    # 5. Create target-price alert
    alert_res = client.post(
        "/api/alerts",
        json={"product_id": product_id, "target_price_inr": 95000},
        headers=headers,
    )
    assert alert_res.status_code == 201
    alert_id = alert_res.json()["id"]

    # 6. Trigger test alert & verify unread notification + mark read
    trig_res = client.post(
        "/api/notifications/test-alert",
        json={"product_id": product_id},
        headers=headers,
    )
    assert trig_res.status_code == 200
    assert trig_res.json()["triggered"] is True

    feed = client.get("/api/notifications", headers=headers).json()
    assert feed["unread_count"] >= 1
    notif_id = feed["items"][0]["id"]
    client.patch(f"/api/notifications/{notif_id}/read", headers=headers)

    # 7. Ask Molmitra
    ask_res = client.post(
        f"/api/products/{product_id}/ask",
        json={"question": "Is this a good price right now?"},
        headers=headers,
    )
    assert ask_res.status_code == 200
    assert ask_res.json()["grounded_on_stored_data"] is True

    # 8. Cleanup
    assert client.delete(f"/api/alerts/{alert_id}", headers=headers).status_code == 204
    assert client.delete(f"/api/watchlist/{product_id}", headers=headers).status_code == 204

    app.dependency_overrides.clear()
