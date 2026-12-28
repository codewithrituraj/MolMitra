"""Tests for Phase 3 PriceProvider, DemoProvider, and /api/products endpoints."""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.providers.demo_provider import DEMO_STORES, DemoProvider

TEST_JWT_SECRET = "test-supabase-jwt-secret-must-be-at-least-32-bytes"


def _override_settings() -> Settings:
    return Settings(
        app_env="test",
        supabase_jwt_secret=TEST_JWT_SECRET,
        admin_user_ids="admin-user-1",
    )


def _token_for(user_id: str, role: str = "authenticated") -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user_id,
            "email": f"{user_id}@example.com",
            "role": role,
            "aud": "authenticated",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


def test_demo_provider_has_25_products_2_stores_and_90_day_history() -> None:
    provider = DemoProvider()
    all_items = provider.search_products()
    assert len(all_items) == 25

    sample = provider.get_product_details(all_items[0].id)
    assert sample is not None
    assert len(sample.listings) == 2
    assert {l.store_name for l in sample.listings} == set(DEMO_STORES)
    assert len(sample.history) == 90
    assert sample.is_demo_data is True

    quote = provider.get_current_price(all_items[0].id)
    assert quote is not None
    assert quote.lowest_price_inr == sample.lowest_price_inr


def test_demo_provider_never_merges_different_variants() -> None:
    provider = DemoProvider()
    iphones = provider.search_products(query="iPhone 16")
    variants = {p.variant for p in iphones}
    assert len(iphones) >= 2
    assert len(variants) == len(iphones)


def test_get_products_filter_and_sort() -> None:
    client = TestClient(app)

    res = client.get("/api/products", params={"category": "Laptops", "sort": "price_asc"})
    assert res.status_code == 200
    items = res.json()["items"]
    assert len(items) >= 4
    prices = [item["lowest_price_inr"] for item in items]
    assert prices == sorted(prices)


def test_get_product_detail_and_404() -> None:
    client = TestClient(app)

    ok_res = client.get("/api/products/macbook-air-m3-16-512")
    assert ok_res.status_code == 200
    assert ok_res.json()["id"] == "macbook-air-m3-16-512"

    missing_res = client.get("/api/products/does-not-exist")
    assert missing_res.status_code == 404


def test_admin_only_create_product_and_variant_isolation() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)

    payload = {
        "name": "Test Router AX3000",
        "brand": "TP-Link",
        "model_number": "AX55",
        "variant": "Single Pack",
        "category": "Accessories",
        "store_name": "Amazon India (Demo)",
        "product_url": "https://www.amazon.in/dp/B0TESTROUTER",
        "selling_price_inr": 5999,
        "mrp_inr": 7999,
    }

    # Unauthenticated -> 401
    unauth = client.post("/api/products", json=payload)
    assert unauth.status_code == 401

    # Regular authenticated user -> 403 Forbidden
    user_res = client.post(
        "/api/products",
        json=payload,
        headers={"Authorization": f"Bearer {_token_for('regular-user')}"},
    )
    assert user_res.status_code == 403

    # Admin -> 201 Created
    admin_headers = {"Authorization": f"Bearer {_token_for('admin-user-1')}"}
    admin_res = client.post("/api/products", json=payload, headers=admin_headers)
    assert admin_res.status_code == 201

    # Exact same variant -> 409 Conflict
    dup_res = client.post("/api/products", json=payload, headers=admin_headers)
    assert dup_res.status_code == 409

    # Different variant -> 201 Created (never merged!)
    diff_variant = {**payload, "variant": "2-Pack Mesh"}
    diff_res = client.post("/api/products", json=diff_variant, headers=admin_headers)
    assert diff_res.status_code == 201

    app.dependency_overrides.clear()


def test_track_product_submission_is_private_and_pending() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)

    user_a_headers = {"Authorization": f"Bearer {_token_for('user-a')}"}
    user_b_headers = {"Authorization": f"Bearer {_token_for('user-b')}"}

    # Invalid URL -> 422
    bad = client.post(
        "/api/products/track",
        json={"url": "not a url", "product_name": "Bad Link"},
        headers=user_a_headers,
    )
    assert bad.status_code == 422

    # Valid URL -> saved as pending without scraping
    good = client.post(
        "/api/products/track",
        json={
            "url": "https://www.flipkart.com/demo-custom-item?ref=123",
            "product_name": "Keychron K2 Pro",
            "brand": "Keychron",
            "variant": "RGB / Brown Switch",
            "category": "Accessories",
            "entered_price_inr": 9499,
        },
        headers=user_a_headers,
    )
    assert good.status_code == 201
    created = good.json()
    assert created["status"] == "pending"
    assert created["store_name"] == "Flipkart"

    # User A sees it; User B does NOT see User A's private submission
    a_list = client.get("/api/products/pending", headers=user_a_headers).json()["items"]
    b_list = client.get("/api/products/pending", headers=user_b_headers).json()["items"]
    assert any(item["id"] == created["id"] for item in a_list)
    assert all(item["id"] != created["id"] for item in b_list)

    app.dependency_overrides.clear()
