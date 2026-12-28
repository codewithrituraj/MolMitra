"""Tests for Phase 7 Price Intelligence, MRP check, alternatives, and Ask Molmitra."""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.providers.base import PriceHistoryPoint, ProductDetail, StoreListingItem
from app.providers.demo_provider import DemoProvider
from app.services.intelligence import (
    SlidingWindowRateLimiter,
    check_mrp_discount,
    evaluate_deal_verdict,
    find_cheaper_alternatives,
)

TEST_JWT_SECRET = "test-supabase-jwt-secret-must-be-at-least-32-bytes"


def _settings(rate_limit: int = 10) -> Settings:
    return Settings(
        app_env="test",
        supabase_jwt_secret=TEST_JWT_SECRET,
        ask_molmitra_rate_limit_per_minute=rate_limit,
    )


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


def _product_with_price(current: float, avg_90: float, mrp: float = 120000) -> ProductDetail:
    return ProductDetail(
        id="p-test",
        name="Test Laptop",
        normalized_name="test laptop",
        brand="Brand",
        model_number="M1",
        variant="16GB",
        category="Laptops",
        lowest_price_inr=current,
        lowest_store_name="Amazon India (Demo)",
        previous_price_inr=avg_90,
        lowest_price_90d=min(current, avg_90 * 0.9),
        highest_price_90d=max(current, avg_90 * 1.1),
        average_price_90d=avg_90,
        listings=[
            StoreListingItem(
                store_name="Amazon India (Demo)",
                product_url="https://www.amazon.in/dp/demo",
                current_price_inr=current,
                mrp_inr=mrp,
                effective_price_inr=current,
            )
        ],
    )


def test_deal_verdict_labels_and_not_enough_data() -> None:
    s = _settings()
    long_history = [PriceHistoryPoint(date=f"D{i}", price=100000) for i in range(30)]
    short_history = [PriceHistoryPoint(date=f"D{i}", price=100000) for i in range(5)]

    v_short = evaluate_deal_verdict(_product_with_price(95000, 100000), short_history, s)
    assert v_short.label == "Not enough data"

    v_great = evaluate_deal_verdict(_product_with_price(90000, 100000), long_history, s)
    assert v_great.label == "Great price"
    assert v_great.trend_estimate.is_estimate is True
    assert v_great.trend_estimate.label == "Estimate"

    v_good = evaluate_deal_verdict(_product_with_price(96000, 100000), long_history, s)
    assert v_good.label == "Good price"

    v_avg = evaluate_deal_verdict(_product_with_price(100000, 100000), long_history, s)
    assert v_avg.label == "Average price"

    v_exp = evaluate_deal_verdict(_product_with_price(106000, 100000), long_history, s)
    assert v_exp.label == "Relatively expensive"


def test_mrp_discount_check_genuine_vs_inflated() -> None:
    genuine = check_mrp_discount(_product_with_price(90000, 100000, mrp=120000))
    assert genuine.verdict == "Genuine discount"

    inflated = check_mrp_discount(_product_with_price(105000, 100000, mrp=140000))
    assert inflated.verdict == "Inflated MRP claim"


def test_cheaper_alternatives_same_category_and_lower_price() -> None:
    provider = DemoProvider()
    target = provider.get_product_details("macbook-air-m3-16-512")
    assert target is not None
    alts = find_cheaper_alternatives(target, provider)
    assert len(alts) > 0
    assert all(a.lowest_price_inr < target.lowest_price_inr for a in alts)
    assert all(a.savings_inr > 0 for a in alts)


def test_intelligence_and_ask_molmitra_rate_limit() -> None:
    app.dependency_overrides[get_settings] = lambda: _settings(rate_limit=2)
    client = TestClient(app)

    intel_res = client.get("/api/products/macbook-air-m3-16-512/intelligence")
    assert intel_res.status_code == 200
    data = intel_res.json()
    assert data["verdict"]["label"] in {
        "Great price",
        "Good price",
        "Average price",
        "Relatively expensive",
        "Not enough data",
    }
    assert data["verdict"]["trend_estimate"]["is_estimate"] is True
    assert len(data["alternatives"]) > 0

    # Ask requires auth
    assert (
        client.post(
            "/api/products/macbook-air-m3-16-512/ask",
            json={"question": "Is this a good price?"},
        ).status_code
        == 401
    )

    headers = {"Authorization": f"Bearer {_token_for('ask-user-1')}"}
    r1 = client.post(
        "/api/products/macbook-air-m3-16-512/ask",
        json={"question": "Is this a good price?"},
        headers=headers,
    )
    assert r1.status_code == 200
    assert r1.json()["grounded_on_stored_data"] is True

    r2 = client.post(
        "/api/products/macbook-air-m3-16-512/ask",
        json={"question": "Is the MRP discount real?"},
        headers=headers,
    )
    assert r2.status_code == 200

    # 3rd request within 1 minute hits rate limit 429
    r3 = client.post(
        "/api/products/macbook-air-m3-16-512/ask",
        json={"question": "Are there cheaper alternatives?"},
        headers=headers,
    )
    assert r3.status_code == 429

    app.dependency_overrides.clear()
