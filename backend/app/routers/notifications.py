"""Phase 6 Notification API routes: in-app, Resend email, Web Push, and Telegram."""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.config import Settings, get_settings
from app.providers.base import PriceProvider
from app.routers.alerts import get_alerts_service
from app.routers.products import get_price_provider
from app.services.intelligence import SlidingWindowRateLimiter
from app.services.notifications import (
    AlertEvaluationOutcome,
    DeliveryRecord,
    InAppNotification,
    NotificationPreferences,
    NotificationPreferencesUpdate,
    NotificationService,
    PushSubscriptionInput,
    PushSubscriptionRecord,
    TelegramLinkRecord,
)
from app.services.user_tracking import AlertsService, _AlertRecord

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

_notification_service = NotificationService()
_telegram_confirm_limiter = SlidingWindowRateLimiter()


def get_notification_service() -> NotificationService:
    """Return shared NotificationService instance."""
    return _notification_service


class NotificationFeedResponse(BaseModel):
    """User's in-app notifications, unread count, and delivery ledger."""

    items: list[InAppNotification]
    unread_count: int
    deliveries: list[DeliveryRecord]


class TelegramConfirmRequest(BaseModel):
    """Confirm a Telegram one-time linking code."""

    code: str
    chat_id: str
    telegram_username: str | None = None


class TestAlertRequest(BaseModel):
    """Trigger a test alert using demo product data."""

    product_id: str = "macbook-air-m3-16-512"


@router.get("", response_model=NotificationFeedResponse)
def list_my_notifications(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> NotificationFeedResponse:
    """List the signed-in user's notifications and delivery statuses."""
    return NotificationFeedResponse(
        items=service.list_notifications(user.id),
        unread_count=service.unread_count(user.id),
        deliveries=service.list_deliveries(user.id),
    )


@router.patch("/{notification_id}/read", response_model=InAppNotification)
def mark_notification_read(
    notification_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> InAppNotification:
    item = service.mark_read(user.id, notification_id)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    return item


@router.post("/read-all")
def mark_all_notifications_read(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> dict[str, int]:
    updated = service.mark_all_read(user.id)
    return {"marked_read": updated}


@router.get("/preferences", response_model=NotificationPreferences)
def get_preferences(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> NotificationPreferences:
    return service.get_preferences(user.id, default_email=user.email)


@router.put("/preferences", response_model=NotificationPreferences)
def update_preferences(
    payload: NotificationPreferencesUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> NotificationPreferences:
    return service.update_preferences(user.id, payload, default_email=user.email)


@router.post("/unsubscribe-all", response_model=NotificationPreferences)
def unsubscribe_all(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> NotificationPreferences:
    return service.unsubscribe_all(user.id)


@router.get("/push/vapid-key")
def get_vapid_public_key(settings: Settings = Depends(get_settings)) -> dict[str, str]:
    return {"public_key": settings.vapid_public_key}


@router.post("/push/subscribe", response_model=PushSubscriptionRecord)
def subscribe_push(
    payload: PushSubscriptionInput,
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> PushSubscriptionRecord:
    return service.save_push_subscription(user.id, payload)


@router.delete("/push/unsubscribe")
def unsubscribe_push(
    endpoint: str | None = None,
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> dict[str, int]:
    removed = service.remove_push_subscriptions(user.id, endpoint=endpoint)
    return {"removed": removed}


@router.get("/telegram", response_model=TelegramLinkRecord)
def get_telegram_status(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> TelegramLinkRecord:
    return service.get_telegram_link(user.id)


@router.post("/telegram/link-code", response_model=TelegramLinkRecord)
def create_telegram_link_code(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> TelegramLinkRecord:
    return service.generate_telegram_code(user.id)


@router.post("/telegram/confirm", response_model=TelegramLinkRecord)
def confirm_telegram_link(
    payload: TelegramConfirmRequest,
    request: Request,
    service: NotificationService = Depends(get_notification_service),
) -> TelegramLinkRecord:
    client_ip = request.client.host if request.client else "unknown"
    if not _telegram_confirm_limiter.allow(f"tg:{client_ip}", limit_per_minute=5):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many confirmation attempts. Please wait a minute.",
        )
    try:
        return service.confirm_telegram_code(
            code=payload.code,
            chat_id=payload.chat_id,
            telegram_username=payload.telegram_username,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.delete("/telegram/unlink", response_model=TelegramLinkRecord)
def unlink_telegram(
    user: AuthenticatedUser = Depends(get_current_user),
    service: NotificationService = Depends(get_notification_service),
) -> TelegramLinkRecord:
    return service.unlink_telegram(user.id)


@router.post("/test-alert", response_model=AlertEvaluationOutcome)
def trigger_test_alert(
    payload: TestAlertRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    provider: PriceProvider = Depends(get_price_provider),
    alerts_service: AlertsService = Depends(get_alerts_service),
    notif_service: NotificationService = Depends(get_notification_service),
) -> AlertEvaluationOutcome:
    """Trigger a test price-drop alert using demo data across enabled channels."""
    product = provider.get_product_details(payload.product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo product not found.",
        )

    # Create a one-shot armed test alert at current_price + 1000 so it fires cleanly
    test_alert = _AlertRecord(
        id=f"test-alert-{product.id}",
        user_id=user.id,
        product_id=product.id,
        target_price_inr=product.lowest_price_inr + 1000,
        notification_channel="in_app",
        is_active=True,
        armed=True,
        created_at="2026-12-29T00:00:00Z",
        updated_at="2026-12-29T00:00:00Z",
    )
    return notif_service.dispatch_alert(
        alert=test_alert,
        product_name=product.name,
        new_price_inr=product.lowest_price_inr,
        product_available=True,
        settings=settings,
        user_email=user.email,
        is_demo_data=True,
    )
