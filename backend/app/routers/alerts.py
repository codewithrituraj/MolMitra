"""User-scoped Price Alerts API routes for Phase 5."""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.providers.base import PriceProvider
from app.routers.products import get_price_provider
from app.services.user_tracking import (
    AlertCreateRequest,
    AlertItemResponse,
    AlertsService,
    AlertUpdateRequest,
)

router = APIRouter(prefix="/api/alerts", tags=["alerts"])

_alerts_service = AlertsService()


def get_alerts_service() -> AlertsService:
    """Return shared AlertsService instance."""
    return _alerts_service


class AlertListResponse(BaseModel):
    """Response payload for GET /api/alerts."""

    items: list[AlertItemResponse]
    total: int


@router.get("", response_model=AlertListResponse)
def list_alerts(
    user: AuthenticatedUser = Depends(get_current_user),
    service: AlertsService = Depends(get_alerts_service),
    provider: PriceProvider = Depends(get_price_provider),
) -> AlertListResponse:
    """List the signed-in user's target-price alerts."""
    items = service.list_alerts(user.id, provider)
    return AlertListResponse(items=items, total=len(items))


@router.post("", response_model=AlertItemResponse, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    service: AlertsService = Depends(get_alerts_service),
    provider: PriceProvider = Depends(get_price_provider),
) -> AlertItemResponse:
    """Create a target-price alert for the signed-in user."""
    try:
        return service.create_alert(user.id, payload, provider)
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.patch("/{alert_id}", response_model=AlertItemResponse)
def update_alert(
    alert_id: str,
    payload: AlertUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    service: AlertsService = Depends(get_alerts_service),
    provider: PriceProvider = Depends(get_price_provider),
) -> AlertItemResponse:
    """Edit an existing target-price alert."""
    try:
        return service.update_alert(user.id, alert_id, payload, provider)
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.delete("/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alert(
    alert_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service: AlertsService = Depends(get_alerts_service),
) -> None:
    """Delete a target-price alert owned by the signed-in user."""
    deleted = service.delete_alert(user.id, alert_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alert not found.",
        )
