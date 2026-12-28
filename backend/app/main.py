"""FastAPI entry point for Molmitra Phase 1."""

from datetime import datetime, timezone
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.config import get_settings
from app.services.pricing import parse_product_url


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Molmitra consumer price-tracking API (Phase 1).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    """Health check payload."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: str


class ParseUrlRequest(BaseModel):
    """Request payload for product URL validation."""

    url: str


class ParseUrlResponse(BaseModel):
    """Response payload for product URL validation."""

    valid: bool
    normalized_url: str
    hostname: str
    store_name: str
    supported_store: bool
    reason: str | None = None


@app.get("/health", response_model=HealthResponse, tags=["system"])
def health_check() -> HealthResponse:
    """Return service health status for monitoring and the Settings page."""
    return HealthResponse(
        status="ok",
        service="molmitra-api",
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@app.post("/api/v1/parse-url", response_model=ParseUrlResponse, tags=["links"])
def parse_url(payload: ParseUrlRequest) -> ParseUrlResponse:
    """Validate and classify a pasted product URL without scraping."""
    result = parse_product_url(payload.url)
    return ParseUrlResponse(
        valid=result.valid,
        normalized_url=result.normalized_url,
        hostname=result.hostname,
        store_name=result.store_name,
        supported_store=result.supported_store,
        reason=result.reason,
    )
