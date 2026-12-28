"""User-scoped Watchlist and Price Alerts services for Phase 5."""

from datetime import datetime, timezone
from uuid import uuid4
from pydantic import BaseModel, Field

from app.providers.base import PriceProvider
from app.services.pricing import calculate_price_stats


class WatchlistAddRequest(BaseModel):
    """Payload to add a product to the user's watchlist."""

    product_id: str
    target_price_inr: float | None = Field(default=None, gt=0)


class WatchlistUpdateRequest(BaseModel):
    """Payload to update target price on a watchlisted product."""

    target_price_inr: float | None = Field(default=None, gt=0)


class WatchlistItemResponse(BaseModel):
    """Enriched watchlist item with current price, target price, and movement."""

    id: str
    user_id: str
    product_id: str
    product_name: str
    brand: str
    variant: str
    category: str
    store_name: str
    current_price_inr: float
    previous_price_inr: float
    target_price_inr: float | None = None
    change_amount: float
    change_percent: float
    direction: str  # "drop" | "rise" | "stable"
    lowest_price_90d: float
    highest_price_90d: float
    average_price_90d: float
    is_demo_data: bool = True
    created_at: str


class AlertCreateRequest(BaseModel):
    """Payload to create a target-price alert."""

    product_id: str
    target_price_inr: float = Field(gt=0)
    notification_channel: str = Field(
        default="in_app",
        pattern="^(in_app|email|both)$",
    )


class AlertUpdateRequest(BaseModel):
    """Payload to edit an existing target-price alert."""

    target_price_inr: float | None = Field(default=None, gt=0)
    is_active: bool | None = None
    notification_channel: str | None = Field(
        default=None,
        pattern="^(in_app|email|both)$",
    )


class AlertItemResponse(BaseModel):
    """Enriched price alert with live product price context."""

    id: str
    user_id: str
    product_id: str
    product_name: str
    store_name: str
    current_price_inr: float
    target_price_inr: float
    notification_channel: str
    is_active: bool
    armed: bool = True
    triggered: bool
    last_triggered_at: str | None = None
    created_at: str
    updated_at: str
    is_demo_data: bool = True


class _WatchlistRecord(BaseModel):
    id: str
    user_id: str
    product_id: str
    target_price_inr: float | None = None
    created_at: str


class _AlertRecord(BaseModel):
    id: str
    user_id: str
    product_id: str
    target_price_inr: float
    notification_channel: str
    is_active: bool
    armed: bool = True
    last_triggered_at: str | None = None
    created_at: str
    updated_at: str


class WatchlistService:
    """User-scoped watchlist manager (price drops sorted first)."""

    def __init__(self) -> None:
        self._records: dict[tuple[str, str], _WatchlistRecord] = {}

    def add_item(
        self,
        user_id: str,
        req: WatchlistAddRequest,
        provider: PriceProvider,
    ) -> WatchlistItemResponse:
        product = provider.get_product_details(req.product_id)
        if not product:
            raise LookupError("Product not found.")

        key = (user_id, req.product_id)
        existing = self._records.get(key)
        if existing:
            if req.target_price_inr is not None:
                existing.target_price_inr = req.target_price_inr
            record = existing
        else:
            record = _WatchlistRecord(
                id=f"wl-{uuid4().hex[:10]}",
                user_id=user_id,
                product_id=req.product_id,
                target_price_inr=req.target_price_inr,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
            self._records[key] = record

        return self._enrich(record, provider)

    def update_target(
        self,
        user_id: str,
        product_id: str,
        target_price_inr: float | None,
        provider: PriceProvider,
    ) -> WatchlistItemResponse:
        key = (user_id, product_id)
        record = self._records.get(key)
        if not record:
            raise LookupError("Watchlist item not found.")
        record.target_price_inr = target_price_inr
        return self._enrich(record, provider)

    def remove_item(self, user_id: str, product_id: str) -> bool:
        key = (user_id, product_id)
        return self._records.pop(key, None) is not None

    def list_items(
        self,
        user_id: str,
        provider: PriceProvider,
    ) -> list[WatchlistItemResponse]:
        items: list[WatchlistItemResponse] = []
        for (uid, _pid), rec in self._records.items():
            if uid != user_id:
                continue
            try:
                items.append(self._enrich(rec, provider))
            except LookupError:
                continue

        # Sort with price drops first, then biggest drop %
        items.sort(
            key=lambda x: (
                0 if x.direction == "drop" else (1 if x.direction == "stable" else 2),
                x.change_percent,
            )
        )
        return items

    @staticmethod
    def _enrich(
        rec: _WatchlistRecord,
        provider: PriceProvider,
    ) -> WatchlistItemResponse:
        product = provider.get_product_details(rec.product_id)
        if not product:
            raise LookupError("Product not found.")

        stats = calculate_price_stats(
            [product.previous_price_inr, product.lowest_price_inr]
        )
        return WatchlistItemResponse(
            id=rec.id,
            user_id=rec.user_id,
            product_id=product.id,
            product_name=product.name,
            brand=product.brand,
            variant=product.variant,
            category=product.category,
            store_name=product.lowest_store_name,
            current_price_inr=product.lowest_price_inr,
            previous_price_inr=product.previous_price_inr,
            target_price_inr=rec.target_price_inr,
            change_amount=stats.change_amount,
            change_percent=stats.change_percent,
            direction=stats.direction,
            lowest_price_90d=product.lowest_price_90d,
            highest_price_90d=product.highest_price_90d,
            average_price_90d=product.average_price_90d,
            is_demo_data=product.is_demo_data,
            created_at=rec.created_at,
        )


class AlertsService:
    """User-scoped target-price alerts manager."""

    def __init__(self) -> None:
        self._alerts: dict[str, _AlertRecord] = {}

    def create_alert(
        self,
        user_id: str,
        req: AlertCreateRequest,
        provider: PriceProvider,
    ) -> AlertItemResponse:
        product = provider.get_product_details(req.product_id)
        if not product:
            raise LookupError("Product not found.")

        now = datetime.now(timezone.utc).isoformat()
        # Update existing alert for same user + product if present
        for existing in self._alerts.values():
            if existing.user_id == user_id and existing.product_id == req.product_id:
                existing.target_price_inr = req.target_price_inr
                existing.notification_channel = req.notification_channel
                existing.is_active = True
                existing.updated_at = now
                return self._enrich(existing, provider)

        record = _AlertRecord(
            id=f"alert-{uuid4().hex[:10]}",
            user_id=user_id,
            product_id=req.product_id,
            target_price_inr=req.target_price_inr,
            notification_channel=req.notification_channel,
            is_active=True,
            created_at=now,
            updated_at=now,
        )
        self._alerts[record.id] = record
        return self._enrich(record, provider)

    def list_alerts(
        self,
        user_id: str,
        provider: PriceProvider,
    ) -> list[AlertItemResponse]:
        result: list[AlertItemResponse] = []
        for rec in self._alerts.values():
            if rec.user_id != user_id:
                continue
            try:
                result.append(self._enrich(rec, provider))
            except LookupError:
                continue
        result.sort(key=lambda a: a.updated_at, reverse=True)
        return result

    def update_alert(
        self,
        user_id: str,
        alert_id: str,
        req: AlertUpdateRequest,
        provider: PriceProvider,
    ) -> AlertItemResponse:
        rec = self._alerts.get(alert_id)
        if not rec or rec.user_id != user_id:
            raise LookupError("Alert not found.")

        if req.target_price_inr is not None:
            rec.target_price_inr = req.target_price_inr
        if req.is_active is not None:
            rec.is_active = req.is_active
        if req.notification_channel is not None:
            rec.notification_channel = req.notification_channel
        rec.updated_at = datetime.now(timezone.utc).isoformat()
        return self._enrich(rec, provider)

    def delete_alert(self, user_id: str, alert_id: str) -> bool:
        rec = self._alerts.get(alert_id)
        if not rec or rec.user_id != user_id:
            return False
        del self._alerts[alert_id]
        return True

    @staticmethod
    def _enrich(rec: _AlertRecord, provider: PriceProvider) -> AlertItemResponse:
        product = provider.get_product_details(rec.product_id)
        if not product:
            raise LookupError("Product not found.")

        triggered = product.lowest_price_inr <= rec.target_price_inr
        return AlertItemResponse(
            id=rec.id,
            user_id=rec.user_id,
            product_id=product.id,
            product_name=product.name,
            store_name=product.lowest_store_name,
            current_price_inr=product.lowest_price_inr,
            target_price_inr=rec.target_price_inr,
            notification_channel=rec.notification_channel,
            is_active=rec.is_active,
            armed=rec.armed,
            triggered=triggered,
            last_triggered_at=rec.last_triggered_at,
            created_at=rec.created_at,
            updated_at=rec.updated_at,
            is_demo_data=product.is_demo_data,
        )
