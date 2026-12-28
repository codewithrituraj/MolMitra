"""FastAPI entry point for Molmitra Phase 1."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
import fcntl
from pathlib import Path
from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.config import get_settings
from app.routers import alerts as alerts_router
from app.routers import intelligence as intelligence_router
from app.routers import notifications as notifications_router
from app.routers import products as products_router
from app.routers import watchlist as watchlist_router
from app.services.pricing import parse_product_url


settings = get_settings()


def _scheduled_collect_job() -> None:
    """Periodic APScheduler job that collects prices through the active provider."""
    products_router.get_tracker_engine().collect_prices(
        products_router.get_price_provider()
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure APScheduler runs in at most one worker process via an OS file lock."""
    scheduler: BackgroundScheduler | None = None
    lock_file = None

    if settings.enable_scheduler:
        try:
            lock_path = Path("/tmp/molmitra_scheduler.lock")
            lock_file = lock_path.open("w")
            fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            scheduler = BackgroundScheduler(timezone="UTC")
            scheduler.add_job(
                _scheduled_collect_job,
                trigger="interval",
                minutes=60,
                id="molmitra-price-collector",
                replace_existing=True,
            )
            scheduler.start()
            _scheduled_collect_job()
        except OSError:
            # Another worker already holds the scheduler lock
            if lock_file is not None:
                lock_file.close()
                lock_file = None

    try:
        yield
    finally:
        if scheduler is not None:
            scheduler.shutdown(wait=False)
        if lock_file is not None:
            try:
                fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)
            finally:
                lock_file.close()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Molmitra consumer price-tracking API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach baseline security headers to every API response."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

app.include_router(products_router.router)
app.include_router(intelligence_router.router)
app.include_router(watchlist_router.router)
app.include_router(alerts_router.router)
app.include_router(notifications_router.router)


class HealthResponse(BaseModel):
    """Health check payload."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: str


class ParseUrlRequest(BaseModel):
    """Request payload for product URL validation."""

    url: str = Field(min_length=1, max_length=2048)


class ParseUrlResponse(BaseModel):
    """Response payload for product URL validation."""

    valid: bool
    normalized_url: str
    hostname: str
    store_name: str
    supported_store: bool
    reason: str | None = None


class AuthMeResponse(BaseModel):
    """Verified Supabase user profile returned by /api/v1/auth/me."""

    id: str
    email: str | None = None
    role: str
    verified: bool = True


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


@app.get("/api/v1/auth/me", response_model=AuthMeResponse, tags=["auth"])
def get_me(user: AuthenticatedUser = Depends(get_current_user)) -> AuthMeResponse:
    """Return the authenticated Supabase user after verifying the Bearer JWT."""
    return AuthMeResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        verified=True,
    )
