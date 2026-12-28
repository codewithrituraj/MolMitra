"""Tests for Phase 4 Price Tracking Engine, period calculations, and APIs."""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.providers.base import (
    CurrentPriceQuote,
    PriceHistoryPoint,
    PriceProvider,
    ProductDetail,
    ProductSummary,
)
from app.routers.products import get_price_provider
from app.services.tracker import PriceTrackerEngine, calculate_period_stats


def _sample_points(count: int = 90) -> list[PriceHistoryPoint]:
    return [
        PriceHistoryPoint(date=f"Day {i + 1}", price=float(10000 - (i * 20)))
        for i in range(count)
    ]


def test_calculate_period_stats_7d_30d_90d() -> None:
    points = _sample_points(90)

    w7, s7 = calculate_period_stats(points, period="7d")
    assert len(w7) == 7
    assert s7.has_data is True
    assert s7.days == 7
    assert s7.lowest_price == w7[-1].price
    assert s7.highest_price == w7[0].price
    assert s7.direction == "drop"
    assert s7.change_percent < 0
    assert "7 days" in s7.summary

    w30, s30 = calculate_period_stats(points, period="30d")
    assert len(w30) == 30
    assert s30.days == 30
    assert "30 days" in s30.summary

    w90, s90 = calculate_period_stats(points, period="90d")
    assert len(w90) == 90
    assert s90.days == 90
    assert s90.average_price == round(sum(p.price for p in w90) / 90, 2)


def test_calculate_period_stats_missing_data() -> None:
    window, stats = calculate_period_stats([], period="30d")
    assert window == []
    assert stats.has_data is False
    assert stats.current_price is None
    assert "No price history" in stats.summary


def test_tracker_append_only_and_deduplication() -> None:
    class StubProvider(PriceProvider):
        def __init__(self) -> None:
            self.price = 25000.0

        def search_products(self, query: str = "", category: str = "All", sort_by: str = "relevance") -> list[ProductSummary]:
            return [
                ProductSummary(
                    id="p1",
                    name="Test Item",
                    normalized_name="test item",
                    brand="Sony",
                    model_number="M1",
                    variant="Black",
                    category="Audio",
                    lowest_price_inr=self.price,
                    lowest_store_name="Amazon India (Demo)",
                    previous_price_inr=self.price,
                    lowest_price_90d=self.price,
                    highest_price_90d=self.price,
                    average_price_90d=self.price,
                )
            ]

        def get_product_details(self, product_id: str) -> ProductDetail | None:
            return None

        def get_current_price(self, product_id: str) -> CurrentPriceQuote | None:
            return CurrentPriceQuote(
                product_id=product_id,
                lowest_price_inr=self.price,
                store_name="Amazon India (Demo)",
            )

    engine = PriceTrackerEngine()
    provider = StubProvider()

    first = engine.collect_prices(provider, bucket="2026-12-29-03")
    assert first.appended == 1
    assert first.skipped_duplicates == 0

    # Repeated run in same bucket -> deduplicated
    second = engine.collect_prices(provider, bucket="2026-12-29-03")
    assert second.appended == 0
    assert second.skipped_duplicates == 1

    # Price changes in a new bucket -> appended without overwriting old observation
    provider.price = 24000.0
    third = engine.collect_prices(provider, bucket="2026-12-29-04")
    assert third.appended == 1
    combined = engine.get_combined_history("p1", [])
    assert [pt.price for pt in combined] == [25000.0, 24000.0]


def test_tracker_handles_unavailable_and_provider_errors() -> None:
    class FlakyProvider(PriceProvider):
        def search_products(self, query: str = "", category: str = "All", sort_by: str = "relevance") -> list[ProductSummary]:
            return [
                ProductSummary(
                    id="unavail",
                    name="Unavailable",
                    normalized_name="unavailable",
                    brand="A",
                    model_number="1",
                    variant="V1",
                    category="Audio",
                    lowest_price_inr=1000,
                    lowest_store_name="Store",
                    previous_price_inr=1000,
                    lowest_price_90d=1000,
                    highest_price_90d=1000,
                    average_price_90d=1000,
                ),
                ProductSummary(
                    id="broken",
                    name="Broken",
                    normalized_name="broken",
                    brand="B",
                    model_number="2",
                    variant="V1",
                    category="Audio",
                    lowest_price_inr=1000,
                    lowest_store_name="Store",
                    previous_price_inr=1000,
                    lowest_price_90d=1000,
                    highest_price_90d=1000,
                    average_price_90d=1000,
                ),
            ]

        def get_product_details(self, product_id: str) -> ProductDetail | None:
            raise RuntimeError("Upstream timeout")

        def get_current_price(self, product_id: str) -> CurrentPriceQuote | None:
            if product_id == "broken":
                raise RuntimeError("Upstream 503")
            return None

    engine = PriceTrackerEngine()
    result = engine.collect_prices(FlakyProvider(), bucket="2026-12-29-05")
    assert result.checked == 2
    assert result.unavailable == 1
    assert result.errors == 1
    assert len(result.error_messages) == 1


def test_prices_history_and_manual_collect_endpoints() -> None:
    signing_key = "unit-test-supabase-hmac-" + ("0" * 16)
    app.dependency_overrides[get_settings] = lambda: Settings(
        app_env="test",
        supabase_jwt_secret=signing_key,
        admin_user_ids="admin-collect-1",
    )
    client = TestClient(app)

    # Unauthenticated -> 401; regular user -> 403
    assert client.post("/api/products/collect").status_code == 401
    now = datetime.now(timezone.utc)
    user_tok = jwt.encode(
        {"sub": "regular-1", "aud": "authenticated", "exp": int((now + timedelta(minutes=10)).timestamp())},
        signing_key,
        algorithm="HS256",
    )
    assert (
        client.post(
            "/api/products/collect",
            headers={"Authorization": f"Bearer {user_tok}"},
        ).status_code
        == 403
    )

    admin_tok = jwt.encode(
        {"sub": "admin-collect-1", "aud": "authenticated", "exp": int((now + timedelta(minutes=10)).timestamp())},
        signing_key,
        algorithm="HS256",
    )
    collect_res = client.post(
        "/api/products/collect",
        headers={"Authorization": f"Bearer {admin_tok}"},
    )
    app.dependency_overrides.clear()
    assert collect_res.status_code == 200
    assert collect_res.json()["checked"] >= 25

    prices_res = client.get("/api/products/macbook-air-m3-16-512/prices")
    assert prices_res.status_code == 200
    prices_data = prices_res.json()
    assert prices_data["available"] is True
    assert len(prices_data["listings"]) == 2
    assert prices_data["last_checked_at"] is not None

    for period, expected_len in [("7d", 7), ("30d", 30), ("90d", 90)]:
        hist_res = client.get(
            "/api/products/macbook-air-m3-16-512/history",
            params={"period": period},
        )
        assert hist_res.status_code == 200
        hist_data = hist_res.json()
        assert len(hist_data["points"]) == expected_len
        assert hist_data["stats"]["has_data"] is True
        assert hist_data["stats"]["summary"]

    bad_period = client.get(
        "/api/products/macbook-air-m3-16-512/history",
        params={"period": "365d"},
    )
    assert bad_period.status_code == 422


def test_prices_endpoint_handles_provider_error() -> None:
    class ErrorProvider(PriceProvider):
        def search_products(self, query: str = "", category: str = "All", sort_by: str = "relevance") -> list[ProductSummary]:
            return []

        def get_product_details(self, product_id: str) -> ProductDetail | None:
            raise RuntimeError("Provider down")

        def get_current_price(self, product_id: str) -> CurrentPriceQuote | None:
            return None

    app.dependency_overrides[get_price_provider] = lambda: ErrorProvider()
    client = TestClient(app)
    res = client.get("/api/products/macbook-air-m3-16-512/prices")
    app.dependency_overrides.clear()

    assert res.status_code == 502
