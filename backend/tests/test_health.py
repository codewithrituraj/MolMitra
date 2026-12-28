"""Tests for Molmitra health and URL parsing endpoints."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "molmitra-api"
    assert "version" in data
    assert "timestamp" in data


def test_parse_url_endpoint_supported_store() -> None:
    response = client.post(
        "/api/v1/parse-url",
        json={"url": "https://www.amazon.in/dp/B0EXAMPLE?tag=foo"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["valid"] is True
    assert data["supported_store"] is True
    assert data["store_name"] == "Amazon India"
    assert data["normalized_url"] == "https://www.amazon.in/dp/B0EXAMPLE"
