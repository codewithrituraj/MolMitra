"""User-scoped Watchlist API routes for Phase 5."""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.providers.base import PriceProvider
from app.routers.products import get_price_provider
from app.services.user_tracking import (
    WatchlistAddRequest,
    WatchlistItemResponse,
    WatchlistService,
    WatchlistUpdateRequest,
)

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])

_watchlist_service = WatchlistService()


def get_watchlist_service() -> WatchlistService:
    """Return shared WatchlistService instance."""
    return _watchlist_service


class WatchlistListResponse(BaseModel):
    """Response payload for GET /api/watchlist."""

    items: list[WatchlistItemResponse]
    total: int


@router.get("", response_model=WatchlistListResponse)
def list_watchlist(
    user: AuthenticatedUser = Depends(get_current_user),
    service: WatchlistService = Depends(get_watchlist_service),
    provider: PriceProvider = Depends(get_price_provider),
) -> WatchlistListResponse:
    """List the signed-in user's watchlist with price drops shown first."""
    items = service.list_items(user.id, provider)
    return WatchlistListResponse(items=items, total=len(items))


@router.post("", response_model=WatchlistItemResponse, status_code=status.HTTP_201_CREATED)
def add_to_watchlist(
    payload: WatchlistAddRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    service: WatchlistService = Depends(get_watchlist_service),
    provider: PriceProvider = Depends(get_price_provider),
) -> WatchlistItemResponse:
    """Add a product to the signed-in user's watchlist."""
    try:
        return service.add_item(user.id, payload, provider)
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.patch("/{product_id}", response_model=WatchlistItemResponse)
def update_watchlist_target(
    product_id: str,
    payload: WatchlistUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    service: WatchlistService = Depends(get_watchlist_service),
    provider: PriceProvider = Depends(get_price_provider),
) -> WatchlistItemResponse:
    """Update target price for a watchlisted product."""
    try:
        return service.update_target(
            user.id, product_id, payload.target_price_inr, provider
        )
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_from_watchlist(
    product_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service: WatchlistService = Depends(get_watchlist_service),
) -> None:
    """Remove a product from the signed-in user's watchlist."""
    removed = service.remove_item(user.id, product_id)
    if not removed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Watchlist item not found.",
        )
