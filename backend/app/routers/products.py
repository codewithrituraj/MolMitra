"""Product catalogue and track-submission API routes for Phase 3."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.config import Settings, get_settings
from app.providers.base import ProductDetail, ProductSummary
from app.providers.demo_provider import DemoProvider
from app.services.products import (
    AdminCreateProductRequest,
    PendingListing,
    PendingListingStore,
    TrackProductRequest,
    create_admin_product,
    is_admin_user,
)

router = APIRouter(prefix="/api/products", tags=["products"])

_demo_provider = DemoProvider()
_pending_store = PendingListingStore()


def get_price_provider() -> DemoProvider:
    """Return the active PriceProvider instance."""
    return _demo_provider


def get_pending_store() -> PendingListingStore:
    """Return the private pending-listing store."""
    return _pending_store


class ProductListResponse(BaseModel):
    """Response payload for GET /api/products."""

    items: list[ProductSummary]
    total: int
    is_demo_data: bool = True


class PendingListResponse(BaseModel):
    """Response payload for user's own pending submissions."""

    items: list[PendingListing]
    total: int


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
