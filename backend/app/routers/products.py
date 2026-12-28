"""Product catalogue and track-submission API routes for Phase 3."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.config import Settings, get_settings
from app.providers.base import (
    PriceHistoryPoint,
    PriceProvider,
    ProductDetail,
    ProductSummary,
    StoreListingItem,
)
from app.providers.demo_provider import DemoProvider
from app.services.products import (
    AdminCreateProductRequest,
    PendingListing,
    PendingListingStore,
    TrackProductRequest,
    create_admin_product,
    is_admin_user,
)
from app.services.tracker import (
    CollectionRunResult,
    PeriodStats,
    PriceTrackerEngine,
    calculate_period_stats,
)

router = APIRouter(prefix="/api/products", tags=["products"])

_demo_provider = DemoProvider()
_pending_store = PendingListingStore()
_tracker_engine = PriceTrackerEngine()


def get_price_provider() -> PriceProvider:
    """Return the active PriceProvider instance."""
    return _demo_provider


def get_pending_store() -> PendingListingStore:
    """Return the private pending-listing store."""
    return _pending_store


def get_tracker_engine() -> PriceTrackerEngine:
    """Return the shared PriceTrackerEngine instance."""
    return _tracker_engine


class ProductListResponse(BaseModel):
    """Response payload for GET /api/products."""

    items: list[ProductSummary]
    total: int
    is_demo_data: bool = True


class PendingListResponse(BaseModel):
    """Response payload for user's own pending submissions."""

    items: list[PendingListing]
    total: int


class ProductPricesResponse(BaseModel):
    """Store comparison and latest price check for a product."""

    product_id: str
    product_name: str
    lowest_price_inr: float | None = None
    lowest_store_name: str | None = None
    available: bool = True
    listings: list[StoreListingItem]
    last_checked_at: str | None = None
    is_demo_data: bool = True


class ProductHistoryResponse(BaseModel):
    """Period-scoped price history and statistics."""

    product_id: str
    period: str
    points: list[PriceHistoryPoint]
    stats: PeriodStats
    last_checked_at: str | None = None
    is_demo_data: bool = True


@router.get("", response_model=ProductListResponse)
def list_products(
    q: str = Query(default="", description="Search query"),
    category: str = Query(default="All", description="Category filter"),
    sort: str = Query(
        default="relevance",
        pattern="^(relevance|price_asc|price_desc|drop_desc)$",
    ),
    provider: DemoProvider = Depends(get_price_provider),
) -> ProductListResponse:
    """List and filter products from the active PriceProvider."""
    items = provider.search_products(query=q, category=category, sort_by=sort)
    return ProductListResponse(items=items, total=len(items), is_demo_data=True)


@router.get("/pending", response_model=PendingListResponse)
def list_my_pending_submissions(
    user: AuthenticatedUser = Depends(get_current_user),
    store: PendingListingStore = Depends(get_pending_store),
) -> PendingListResponse:
    """Return only the signed-in user's private pending submissions."""
    items = store.list_for_user(user.id)
    return PendingListResponse(items=items, total=len(items))


@router.get("/{product_id}", response_model=ProductDetail)
def get_product_detail(
    product_id: str,
    provider: DemoProvider = Depends(get_price_provider),
) -> ProductDetail:
    """Return full product details, store listings, and 90-day price history."""
    product = provider.get_product_details(product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )
    return product


@router.post("", response_model=ProductDetail, status_code=status.HTTP_201_CREATED)
def admin_add_product(
    payload: AdminCreateProductRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    provider: DemoProvider = Depends(get_price_provider),
) -> ProductDetail:
    """Admin-only endpoint to add a new product variant to the shared catalogue."""
    if not is_admin_user(user, settings):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins may edit the shared catalogue.",
        )

    try:
        return create_admin_product(provider, payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except FileExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.get("/{product_id}/prices", response_model=ProductPricesResponse)
def get_product_prices(
    product_id: str,
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
) -> ProductPricesResponse:
    """Return store comparison sorted by effective price and last checked timestamp."""
    try:
        product = provider.get_product_details(product_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Price provider error: {exc}",
        ) from exc

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    sorted_listings = sorted(product.listings, key=lambda l: l.effective_price_inr)
    in_stock = [l for l in sorted_listings if l.availability_status != "out_of_stock"]
    best = in_stock[0] if in_stock else (sorted_listings[0] if sorted_listings else None)

    return ProductPricesResponse(
        product_id=product.id,
        product_name=product.name,
        lowest_price_inr=best.effective_price_inr if best else None,
        lowest_store_name=best.store_name if best else None,
        available=bool(in_stock),
        listings=sorted_listings,
        last_checked_at=tracker.get_last_checked_at(product.id),
        is_demo_data=product.is_demo_data,
    )


@router.get("/{product_id}/history", response_model=ProductHistoryResponse)
def get_product_history(
    product_id: str,
    period: str = Query(default="30d", pattern="^(7d|30d|90d)$"),
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
) -> ProductHistoryResponse:
    """Return 7d, 30d, or 90d price history, stats, and one-sentence summary."""
    try:
        product = provider.get_product_details(product_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Price provider error: {exc}",
        ) from exc

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    combined = tracker.get_combined_history(product.id, product.history)
    window, stats = calculate_period_stats(combined, period=period)

    return ProductHistoryResponse(
        product_id=product.id,
        period=period,
        points=window,
        stats=stats,
        last_checked_at=tracker.get_last_checked_at(product.id),
        is_demo_data=product.is_demo_data,
    )


@router.post("/collect", response_model=CollectionRunResult, tags=["engine"])
def trigger_price_collection(
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
) -> CollectionRunResult:
    """Admin-only manual trigger for the scheduled price-collection job."""
    if not is_admin_user(user, settings):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins may trigger manual price collection.",
        )
    return tracker.collect_prices(provider)


@router.post(
    "/track",
    response_model=PendingListing,
    status_code=status.HTTP_201_CREATED,
)
def track_product_submission(
    payload: TrackProductRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    store: PendingListingStore = Depends(get_pending_store),
) -> PendingListing:
    """Validate a pasted product URL without scraping and save user-entered details as pending."""
    try:
        return store.create_submission(user.id, payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.get("/{product_id}/prices", response_model=ProductPricesResponse)
def get_product_prices(
    product_id: str,
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
) -> ProductPricesResponse:
    """Return store comparison sorted by effective price and last checked timestamp."""
    try:
        product = provider.get_product_details(product_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Price provider error: {exc}",
        ) from exc

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    sorted_listings = sorted(product.listings, key=lambda l: l.effective_price_inr)
    in_stock = [l for l in sorted_listings if l.availability_status != "out_of_stock"]
    best = in_stock[0] if in_stock else (sorted_listings[0] if sorted_listings else None)

    return ProductPricesResponse(
        product_id=product.id,
        product_name=product.name,
        lowest_price_inr=best.effective_price_inr if best else None,
        lowest_store_name=best.store_name if best else None,
        available=bool(in_stock),
        listings=sorted_listings,
        last_checked_at=tracker.get_last_checked_at(product.id),
        is_demo_data=product.is_demo_data,
    )


@router.get("/{product_id}/history", response_model=ProductHistoryResponse)
def get_product_history(
    product_id: str,
    period: str = Query(default="30d", pattern="^(7d|30d|90d)$"),
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
) -> ProductHistoryResponse:
    """Return 7d, 30d, or 90d price history, stats, and one-sentence summary."""
    try:
        product = provider.get_product_details(product_id)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Price provider error: {exc}",
        ) from exc

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    combined = tracker.get_combined_history(product.id, product.history)
    window, stats = calculate_period_stats(combined, period=period)

    return ProductHistoryResponse(
        product_id=product.id,
        period=period,
        points=window,
        stats=stats,
        last_checked_at=tracker.get_last_checked_at(product.id),
        is_demo_data=product.is_demo_data,
    )


@router.post("/collect", response_model=CollectionRunResult, tags=["engine"])
def trigger_price_collection(
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
) -> CollectionRunResult:
    """Admin-only manual trigger for the scheduled price-collection job."""
    if not is_admin_user(user, settings):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins may trigger manual price collection.",
        )
    return tracker.collect_prices(provider)
