"""Phase 6 Notification Engine: arming/re-arming, retries, and 4 delivery channels."""

from datetime import datetime, timedelta, timezone
import json
import secrets
from typing import Callable
from uuid import uuid4
import httpx
from pydantic import BaseModel, Field
from pywebpush import WebPushException, webpush

from app.config import Settings
from app.services.pricing import format_inr
from app.services.user_tracking import _AlertRecord

MAX_RETRY_ATTEMPTS = 3


class NotificationPreferences(BaseModel):
    """Per-user channel opt-in settings."""

    user_id: str
    in_app_enabled: bool = True
    email_enabled: bool = False
    push_enabled: bool = False
    telegram_enabled: bool = False
    email_address: str | None = None


class NotificationPreferencesUpdate(BaseModel):
    """Update payload for channel preferences."""

    in_app_enabled: bool | None = None
    email_enabled: bool | None = None
    push_enabled: bool | None = None
    telegram_enabled: bool | None = None
    email_address: str | None = None


class PushSubscriptionInput(BaseModel):
    """Browser PushSubscription JSON payload."""

    endpoint: str
    p256dh: str
    auth: str
    user_agent: str | None = None


class PushSubscriptionRecord(BaseModel):
    """Stored browser push subscription."""

    id: str
    user_id: str
    endpoint: str
    p256dh: str
    auth: str
    user_agent: str | None = None
    is_active: bool = True
    created_at: str


class TelegramLinkRecord(BaseModel):
    """Telegram linking state for a user."""

    user_id: str
    is_linked: bool = False
    telegram_username: str | None = None
    chat_id: str | None = None
    verification_code: str | None = None
    code_expires_at: str | None = None


class InAppNotification(BaseModel):
    """In-app notification item."""

    id: str
    user_id: str
    product_id: str
    product_name: str
    title: str
    message: str
    new_price_inr: float
    target_price_inr: float
    product_url: str
    is_read: bool = False
    is_demo_data: bool = True
    created_at: str


class DeliveryRecord(BaseModel):
    """Tracks delivery status and retry attempts per channel."""

    id: str
    user_id: str
    alert_id: str
    notification_id: str
    channel: str  # "in_app" | "email" | "push" | "telegram"
    status: str  # "pending" | "sent" | "failed" | "skipped"
    attempts: int = 0
    last_error: str | None = None
    created_at: str


class AlertEvaluationOutcome(BaseModel):
    """Result of evaluating one alert against current product price & availability."""

    alert_id: str
    triggered: bool
    rearmed: bool
    reason: str
    deliveries: list[DeliveryRecord] = Field(default_factory=list)


def evaluate_alert_state(
    alert: _AlertRecord,
    *,
    current_price: float,
    product_available: bool,
) -> tuple[bool, bool, str]:
    """
    Evaluate whether an alert should fire or re-arm.
    - Triggers ONLY when: alert.is_active and product_available and current_price <= target and alert.armed.
    - Never repeats while price stays <= target.
    - Re-arms ONLY when current_price > target.
    Returns: (should_trigger, rearmed, reason)
    """
    if not alert.is_active:
        return False, False, "paused"

    if current_price > alert.target_price_inr:
        was_disarmed = not alert.armed
        alert.armed = True
        return False, was_disarmed, "rearmed_above_target" if was_disarmed else "above_target"

    if not product_available:
        return False, False, "product_unavailable"

    if not alert.armed:
        return False, False, "already_triggered_waiting_for_rearm"

    # Trigger and disarm until price rises above target
    alert.armed = False
    alert.last_triggered_at = datetime.now(timezone.utc).isoformat()
    return True, False, "triggered"


def format_short_alert_message(
    *,
    product_name: str,
    new_price_inr: float,
    target_price_inr: float,
    product_path: str,
    frontend_url: str,
) -> tuple[str, str, str]:
    """Build concise title, short message, and full product link."""
    base = frontend_url.rstrip("/")
    full_link = f"{base}{product_path}"
    title = f"Price drop: {product_name}"
    message = (
        f"{product_name} is now {format_inr(new_price_inr)} "
        f"(target {format_inr(target_price_inr)}). View: {full_link}"
    )
    return title, message, full_link


def send_with_retries(
    send_fn: Callable[[], None],
    *,
    max_attempts: int = MAX_RETRY_ATTEMPTS,
) -> tuple[str, int, str | None]:
    """Run a channel send function with bounded retries."""
    attempts = 0
    last_error: str | None = None
    while attempts < max_attempts:
        attempts += 1
        try:
            send_fn()
            return "sent", attempts, None
        except Exception as exc:
            last_error = str(exc)
    return "failed", attempts, last_error


class NotificationService:
    """Manages preferences, Web Push subscriptions, Telegram linking, and 4-channel delivery."""

    def __init__(self) -> None:
        self._prefs: dict[str, NotificationPreferences] = {}
        self._push_subs: dict[str, list[PushSubscriptionRecord]] = {}
        self._telegram_links: dict[str, TelegramLinkRecord] = {}
        self._in_app: dict[str, list[InAppNotification]] = {}
        self._deliveries: dict[str, list[DeliveryRecord]] = {}

    def get_preferences(
        self,
        user_id: str,
        default_email: str | None = None,
    ) -> NotificationPreferences:
        pref = self._prefs.get(user_id)
        if not pref:
            pref = NotificationPreferences(
                user_id=user_id,
                in_app_enabled=True,
                email_address=default_email,
            )
            self._prefs[user_id] = pref
        return pref

    def update_preferences(
        self,
        user_id: str,
        update: NotificationPreferencesUpdate,
        default_email: str | None = None,
    ) -> NotificationPreferences:
        pref = self.get_preferences(user_id, default_email=default_email)
        if update.in_app_enabled is not None:
            pref.in_app_enabled = update.in_app_enabled
        if update.email_enabled is not None:
            pref.email_enabled = update.email_enabled
        if update.push_enabled is not None:
            pref.push_enabled = update.push_enabled
        if update.telegram_enabled is not None:
            pref.telegram_enabled = update.telegram_enabled
        if update.email_address is not None:
            pref.email_address = update.email_address.strip() or None
        return pref

    def unsubscribe_all(self, user_id: str) -> NotificationPreferences:
        """Easy unsubscribe: disable all external & in-app alert channels."""
        pref = self.get_preferences(user_id)
        pref.in_app_enabled = False
        pref.email_enabled = False
        pref.push_enabled = False
        pref.telegram_enabled = False
        return pref

    def save_push_subscription(
        self,
        user_id: str,
        sub: PushSubscriptionInput,
    ) -> PushSubscriptionRecord:
        subs = self._push_subs.setdefault(user_id, [])
        for existing in subs:
            if existing.endpoint == sub.endpoint:
                existing.p256dh = sub.p256dh
                existing.auth = sub.auth
                existing.is_active = True
                return existing

        record = PushSubscriptionRecord(
            id=f"push-{uuid4().hex[:10]}",
            user_id=user_id,
            endpoint=sub.endpoint,
            p256dh=sub.p256dh,
            auth=sub.auth,
            user_agent=sub.user_agent,
            is_active=True,
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        subs.append(record)
        self.get_preferences(user_id).push_enabled = True
        return record

    def remove_push_subscriptions(self, user_id: str, endpoint: str | None = None) -> int:
        subs = self._push_subs.get(user_id, [])
        if endpoint:
            before = len(subs)
            self._push_subs[user_id] = [s for s in subs if s.endpoint != endpoint]
            removed = before - len(self._push_subs[user_id])
        else:
            removed = len(subs)
            self._push_subs[user_id] = []
        if not self._push_subs.get(user_id):
            self.get_preferences(user_id).push_enabled = False
        return removed

    def generate_telegram_code(self, user_id: str) -> TelegramLinkRecord:
        """Generate a 15-minute one-time linking code for Telegram."""
        code = f"MLM-{secrets.token_hex(3).upper()}"
        expires = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        rec = self._telegram_links.get(user_id)
        if not rec:
            rec = TelegramLinkRecord(user_id=user_id)
            self._telegram_links[user_id] = rec
        rec.verification_code = code
        rec.code_expires_at = expires
        return rec

    def confirm_telegram_code(
        self,
        *,
        code: str,
        chat_id: str,
        telegram_username: str | None = None,
    ) -> TelegramLinkRecord:
        """Verify a one-time code and link the user's Telegram chat_id."""
        normalized = code.strip().upper()
        now = datetime.now(timezone.utc)
        for rec in self._telegram_links.values():
            if rec.verification_code and rec.verification_code == normalized:
                if rec.code_expires_at and datetime.fromisoformat(rec.code_expires_at) < now:
                    raise ValueError("This verification code has expired. Generate a new one.")
                rec.chat_id = chat_id.strip()
                rec.telegram_username = telegram_username
                rec.is_linked = True
                # One-time code: clear after use
                rec.verification_code = None
                rec.code_expires_at = None
                self.get_preferences(rec.user_id).telegram_enabled = True
                return rec
        raise ValueError("Invalid verification code.")

    def unlink_telegram(self, user_id: str) -> TelegramLinkRecord:
        rec = TelegramLinkRecord(user_id=user_id, is_linked=False)
        self._telegram_links[user_id] = rec
        self.get_preferences(user_id).telegram_enabled = False
        return rec

    def get_telegram_link(self, user_id: str) -> TelegramLinkRecord:
        return self._telegram_links.get(user_id) or TelegramLinkRecord(user_id=user_id)

    def list_notifications(self, user_id: str) -> list[InAppNotification]:
        return list(self._in_app.get(user_id, []))

    def unread_count(self, user_id: str) -> int:
        return sum(1 for n in self._in_app.get(user_id, []) if not n.is_read)

    def mark_read(self, user_id: str, notification_id: str) -> InAppNotification | None:
        for item in self._in_app.get(user_id, []):
            if item.id == notification_id:
                item.is_read = True
                return item
        return None

    def mark_all_read(self, user_id: str) -> int:
        count = 0
        for item in self._in_app.get(user_id, []):
            if not item.is_read:
                item.is_read = True
                count += 1
        return count

    def list_deliveries(self, user_id: str) -> list[DeliveryRecord]:
        return list(self._deliveries.get(user_id, []))

    def dispatch_alert(
        self,
        *,
        alert: _AlertRecord,
        product_name: str,
        new_price_inr: float,
        product_available: bool,
        settings: Settings,
        user_email: str | None = None,
        is_demo_data: bool = True,
        email_sender: Callable[[str, str, str], None] | None = None,
        push_sender: Callable[[PushSubscriptionRecord, str, str, str], None] | None = None,
        telegram_sender: Callable[[str, str], None] | None = None,
    ) -> AlertEvaluationOutcome:
        """Evaluate an alert and deliver across enabled channels with retry tracking."""
        should_trigger, rearmed, reason = evaluate_alert_state(
            alert,
            current_price=new_price_inr,
            product_available=product_available,
        )
        if not should_trigger:
            return AlertEvaluationOutcome(
                alert_id=alert.id,
                triggered=False,
                rearmed=rearmed,
                reason=reason,
            )

        now_iso = datetime.now(timezone.utc).isoformat()
        product_path = f"/products/{alert.product_id}"
        title, message, full_link = format_short_alert_message(
            product_name=product_name,
            new_price_inr=new_price_inr,
            target_price_inr=alert.target_price_inr,
            product_path=product_path,
            frontend_url=settings.frontend_url,
        )

        notif_id = f"notif-{uuid4().hex[:10]}"
        pref = self.get_preferences(alert.user_id, default_email=user_email)
        deliveries: list[DeliveryRecord] = []

        # 1. In-app channel
        if pref.in_app_enabled:
            notif = InAppNotification(
                id=notif_id,
                user_id=alert.user_id,
                product_id=alert.product_id,
                product_name=product_name,
                title=title,
                message=message,
                new_price_inr=new_price_inr,
                target_price_inr=alert.target_price_inr,
                product_url=product_path,
                is_read=False,
                is_demo_data=is_demo_data,
                created_at=now_iso,
            )
            self._in_app.setdefault(alert.user_id, []).insert(0, notif)
            deliveries.append(
                self._record_delivery(
                    alert.user_id, alert.id, notif_id, "in_app", "sent", 1, None, now_iso
                )
            )

        # 2. Email channel (Resend)
        if pref.email_enabled:
            target_email = pref.email_address or user_email
            if not target_email or (not email_sender and not settings.resend_api_key):
                deliveries.append(
                    self._record_delivery(
                        alert.user_id,
                        alert.id,
                        notif_id,
                        "email",
                        "skipped",
                        0,
                        "Missing email address or RESEND_API_KEY.",
                        now_iso,
                    )
                )
            else:
                def _send_email() -> None:
                    if email_sender:
                        email_sender(target_email, title, message)
                        return
                    resp = httpx.post(
                        "https://api.resend.com/emails",
                        headers={"Authorization": f"Bearer {settings.resend_api_key}"},
                        json={
                            "from": settings.resend_from_email,
                            "to": [target_email],
                            "subject": title,
                            "text": f"{message}\n\nManage alerts: {settings.frontend_url.rstrip('/')}/settings",
                        },
                        timeout=10.0,
                    )
                    if resp.status_code >= 400:
                        raise RuntimeError(f"Resend HTTP {resp.status_code}")

                status_val, attempts, err = send_with_retries(_send_email)
                deliveries.append(
                    self._record_delivery(
                        alert.user_id, alert.id, notif_id, "email", status_val, attempts, err, now_iso
                    )
                )

        # 3. Browser Web Push channel
        if pref.push_enabled:
            subs = [s for s in self._push_subs.get(alert.user_id, []) if s.is_active]
            if not subs or (not push_sender and not settings.vapid_private_key):
                deliveries.append(
                    self._record_delivery(
                        alert.user_id,
                        alert.id,
                        notif_id,
                        "push",
                        "skipped",
                        0,
                        "No active push subscription or VAPID_PRIVATE_KEY.",
                        now_iso,
                    )
                )
            else:
                def _send_push() -> None:
                    for sub in subs:
                        if push_sender:
                            push_sender(sub, title, message, full_link)
                            continue
                        try:
                            webpush(
                                subscription_info={
                                    "endpoint": sub.endpoint,
                                    "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
                                },
                                data=json.dumps({"title": title, "body": message, "url": product_path}),
                                vapid_private_key=settings.vapid_private_key,
                                vapid_claims={"sub": settings.vapid_subject},
                            )
                        except WebPushException as exc:
                            raise RuntimeError(str(exc)) from exc

                status_val, attempts, err = send_with_retries(_send_push)
                deliveries.append(
                    self._record_delivery(
                        alert.user_id, alert.id, notif_id, "push", status_val, attempts, err, now_iso
                    )
                )

        # 4. Telegram Bot channel
        if pref.telegram_enabled:
            tg = self.get_telegram_link(alert.user_id)
            if not tg.is_linked or not tg.chat_id or (not telegram_sender and not settings.telegram_bot_token):
                deliveries.append(
                    self._record_delivery(
                        alert.user_id,
                        alert.id,
                        notif_id,
                        "telegram",
                        "skipped",
                        0,
                        "Telegram not linked or TELEGRAM_BOT_TOKEN missing.",
                        now_iso,
                    )
                )
            else:
                def _send_telegram() -> None:
                    if telegram_sender:
                        telegram_sender(tg.chat_id or "", message)
                        return
                    resp = httpx.post(
                        f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage",
                        json={"chat_id": tg.chat_id, "text": message},
                        timeout=10.0,
                    )
                    if resp.status_code >= 400:
                        raise RuntimeError(f"Telegram HTTP {resp.status_code}")

                status_val, attempts, err = send_with_retries(_send_telegram)
                deliveries.append(
                    self._record_delivery(
                        alert.user_id, alert.id, notif_id, "telegram", status_val, attempts, err, now_iso
                    )
                )

        return AlertEvaluationOutcome(
            alert_id=alert.id,
            triggered=True,
            rearmed=False,
            reason="triggered",
            deliveries=deliveries,
        )

    def _record_delivery(
        self,
        user_id: str,
        alert_id: str,
        notification_id: str,
        channel: str,
        status: str,
        attempts: int,
        last_error: str | None,
        created_at: str,
    ) -> DeliveryRecord:
        rec = DeliveryRecord(
            id=f"del-{uuid4().hex[:10]}",
            user_id=user_id,
            alert_id=alert_id,
            notification_id=notification_id,
            channel=channel,
            status=status,
            attempts=attempts,
            last_error=last_error,
            created_at=created_at,
        )
        self._deliveries.setdefault(user_id, []).insert(0, rec)
        return rec
