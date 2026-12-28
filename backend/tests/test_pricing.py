"""Unit tests for Indian price formatting, URL parsing, and price stats."""

import pytest
from app.services.pricing import calculate_price_stats, format_inr, parse_product_url


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (0, "₹0"),
        (999, "₹999"),
        (12499, "₹12,499"),
        (124999, "₹1,24,999"),
        (12345678, "₹1,23,45,678"),
        (-1500, "-₹1,500"),
    ],
)
def test_format_inr(value: int, expected: str) -> None:
    assert format_inr(value) == expected


def test_parse_product_url_empty() -> None:
    res = parse_product_url("   ")
    assert res.valid is False
    assert res.reason is not None


def test_parse_product_url_without_scheme() -> None:
    res = parse_product_url("flipkart.com/product/p/itm123")
    assert res.valid is True
    assert res.supported_store is True
    assert res.store_name == "Flipkart"
    assert res.normalized_url == "https://flipkart.com/product/p/itm123"


def test_parse_product_url_unknown_domain() -> None:
    res = parse_product_url("https://example.com/item/42")
    assert res.valid is True
    assert res.supported_store is False
    assert res.store_name == "example.com"


def test_calculate_price_stats_drop() -> None:
    stats = calculate_price_stats([139999, 134999, 124999])
    assert stats.current_price == 124999
    assert stats.lowest_price == 124999
    assert stats.highest_price == 139999
    assert stats.change_amount == -10000
    assert stats.direction == "drop"


def test_calculate_price_stats_rise() -> None:
    stats = calculate_price_stats([10000, 11000])
    assert stats.change_amount == 1000
    assert stats.change_percent == 10.0
    assert stats.direction == "rise"


def test_calculate_price_stats_empty_raises() -> None:
    with pytest.raises(ValueError):
        calculate_price_stats([])
