"""Tests for Phase 6 Notification Engine, arming/re-arming, retries, and channels."""

from datetime import datetime, timedelta, timezone
import jwt
import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.services.notifications import (
    MAX_RETRY_ATTEMPTS,
    NotificationPreferencesUpdate,
    NotificationService,
    PushSubscriptionInput,
    evaluate_alert_state,
    send_with_retries,
)
from app.services.user_tracking import _AlertRecord

TEST_JWT_SECRET = "test-supabase-jwt-secret-must-be-at-least-32-bytes"


def _override_settings() -> Settings:
    return Settings(
        app_env="test",
        supabase_jwt_secret=TEST_JWT_SECRET,
        frontend_url="https://molmitra.vercel.app",
        resend_api_key="re_test_key",
        vapid_public_key="test-vapid-pub",
        vapid_private_key="test-vapid-priv",
        telegram_bot_token="test-tg-token",
    )


def _token_for(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": user_id,
            "email": f"{user_id}@example.com",
            "role": "authenticated",
            "aud": "authenticated",
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=15)).timestamp()),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )


def _make_alert(target: float = 50000.0, active: bool = True) -> _AlertRecord:
    return _AlertRecord(
        id="a-1",
        user_id="u-1",
        product_id="p-1",
        target_price_inr=target,
        notification_channel="in_app",
        is_active=active,
        armed=True,
        created_at="2026-12-29T00:00:00Z",
        updated_at="2026-12-29T00:00:00Z",
    )


def test_alert_triggers_once_and_rearms_only_above_target() -> None:
    alert = _make_alert(target=50000)

    # Unavailable -> does not trigger
    trig, rearmed, reason = evaluate_alert_state(
        alert, current_price=48000, product_available=False
    )
    assert trig is False
    assert reason == "product_unavailable"

    # Available and <= target -> triggers and disarms
    trig, rearmed, reason = evaluate_alert_state(
        alert, current_price=49000, product_available=True
    )
    assert trig is True
    assert alert.armed is False

    # Still <= target -> does NOT repeat
    trig, rearmed, reason = evaluate_alert_state(
        alert, current_price=47000, product_available=True
    )
    assert trig is False
    assert reason == "already_triggered_waiting_for_rearm"

    # Rises above target -> re-arms without triggering
    trig, rearmed, reason = evaluate_alert_state(
        alert, current_price=52000, product_available=True
    )
    assert trig is False
    assert rearmed is True
    assert alert.armed is True

    # Drops <= target again -> triggers again!
    trig, _, _ = evaluate_alert_state(
        alert, current_price=49500, product_available=True
    )
    assert trig is True


def test_paused_alert_never_triggers() -> None:
    alert = _make_alert(target=50000, active=False)
    trig, _, reason = evaluate_alert_state(
        alert, current_price=40000, product_available=True
    )
    assert trig is False
    assert reason == "paused"


def test_send_with_retries_bounds_failures() -> None:
    calls = 0

    def always_fails() -> None:
        nonlocal calls
        calls += 1
        raise RuntimeError("Network timeout")

    status_val, attempts, err = send_with_retries(always_fails)
    assert status_val == "failed"
    assert attempts == MAX_RETRY_ATTEMPTS
    assert calls == MAX_RETRY_ATTEMPTS
    assert "Network timeout" in (err or "")


def test_dispatch_4_channels_and_telegram_one_time_code() -> None:
    svc = NotificationService()
    settings = _override_settings()

    # Enable all 4 channels
    svc.update_preferences(
        "u-1",
        NotificationPreferencesUpdate(
            in_app_enabled=True,
            email_enabled=True,
            email_address="mitra@example.com",
        ),
    )
    svc.save_push_subscription(
        "u-1",
        PushSubscriptionInput(endpoint="https://push.example/1", p256dh="k", auth="a"),
    )
    tg = svc.generate_telegram_code("u-1")
    code_copy = tg.verification_code
    assert code_copy and code_copy.startswith("MLM-")

    linked = svc.confirm_telegram_code(
        code=code_copy, chat_id="99887766", telegram_username="rituraj"
    )
    assert linked.is_linked is True

    # Code is one-time only
    with pytest.raises(ValueError):
        svc.confirm_telegram_code(code=code_copy, chat_id="111")

    sent_channels: list[str] = []
    outcome = svc.dispatch_alert(
        alert=_make_alert(target=50000),
        product_name="Sony WH-1000XM5",
        new_price_inr=48000,
        product_available=True,
        settings=settings,
        email_sender=lambda *_args: sent_channels.append("email"),
        push_sender=lambda *_args: sent_channels.append("push"),
        telegram_sender=lambda *_args: sent_channels.append("telegram"),
    )

    assert outcome.triggered is True
    assert {d.channel for d in outcome.deliveries} == {"in_app", "email", "push", "telegram"}
    assert all(d.status == "sent" for d in outcome.deliveries)
    assert set(sent_channels) == {"email", "push", "telegram"}
    assert svc.unread_count("u-1") == 1


def test_notifications_api_test_alert_and_unsubscribe() -> None:
    app.dependency_overrides[get_settings] = _override_settings
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token_for('notif-user-1')}"}

    # Trigger test alert with demo data
    res = client.post(
        "/api/notifications/test-alert",
        json={"product_id": "macbook-air-m3-16-512"},
        headers=headers,
    )
    assert res.status_code == 200
    assert res.json()["triggered"] is True

    # Feed shows 1 unread notification
    feed = client.get("/api/notifications", headers=headers).json()
    assert feed["unread_count"] == 1
    notif_id = feed["items"][0]["id"]
    assert "₹" in feed["items"][0]["message"]
    assert "/products/macbook-air-m3-16-512" in feed["items"][0]["message"]

    # Mark read
    client.patch(f"/api/notifications/{notif_id}/read", headers=headers)
    assert client.get("/api/notifications", headers=headers).json()["unread_count"] == 0

    # Easy unsubscribe all
    unsub = client.post("/api/notifications/unsubscribe-all", headers=headers).json()
    assert unsub["in_app_enabled"] is False
    assert unsub["email_enabled"] is False
    assert unsub["push_enabled"] is False
    assert unsub["telegram_enabled"] is False

    app.dependency_overrides.clear()
