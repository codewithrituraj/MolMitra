"""Phase 4 Price Tracking Engine: append-only history, deduplication, and 7/30/90d analytics."""

from datetime import datetime, timezone
from pydantic import BaseModel, Field

from app.providers.base import PriceHistoryPoint, PriceProvider
from app.services.pricing import format_inr


PERIOD_DAYS_MAP: dict[str, int] = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
}


class PeriodStats(BaseModel):
    """Summary statistics over a 7d, 30d, or 90d window."""

    period: str
    days: int
    has_data: bool
    current_price: float | None = None
    lowest_price: float | None = None
    lowest_date: str | None = None
    highest_price: float | None = None
    average_price: float | None = None
    change_amount: float = 0.0
    change_percent: float = 0.0
    direction: str = "stable"  # "drop" | "rise" | "stable"
    summary: str


class PriceObservation(BaseModel):
    """An append-only price observation collected by the scheduler."""

    product_id: str
    store_name: str
    price: float
    recorded_at: str
    bucket: str
    source_status: str = "ok"


class CollectionRunResult(BaseModel):
    """Result of a single price-collection run."""

    checked: int
    appended: int
    skipped_duplicates: int
    unavailable: int
    errors: int
    run_at: str
    error_messages: list[str] = Field(default_factory=list)


def build_period_summary(
    *,
    days: int,
    current_price: float,
    average_price: float,
    change_percent: float,
    direction: str,
) -> str:
    """Generate a calm, one-sentence plain-language summary for above the chart."""
    diff_from_avg = round(current_price - average_price)
    if diff_from_avg < 0:
        avg_phrase = f"{format_inr(abs(diff_from_avg))} below the {days}-day average"
    elif diff_from_avg > 0:
        avg_phrase = f"{format_inr(abs(diff_from_avg))} above the {days}-day average"
    else:
        avg_phrase = f"right at the {days}-day average"

    if direction == "drop":
        return f"Down {abs(change_percent)}% over the last {days} days, and {avg_phrase}."
    if direction == "rise":
        return f"Up {abs(change_percent)}% over the last {days} days, and {avg_phrase}."
    return f"Steady over the last {days} days, {avg_phrase}."


def calculate_period_stats(
    points: list[PriceHistoryPoint],
    period: str = "30d",
) -> tuple[list[PriceHistoryPoint], PeriodStats]:
    """Slice points for the requested period (7d/30d/90d) and compute statistics."""
    days = PERIOD_DAYS_MAP.get(period, 30)
    if not points:
        return [], PeriodStats(
            period=period,
            days=days,
            has_data=False,
            summary=f"No price history recorded for the last {days} days yet.",
        )

    window = points[-days:] if len(points) > days else list(points)
    prices = [float(pt.price) for pt in window]
    current = prices[-1]
    start = prices[0]

    min_idx = min(range(len(window)), key=lambda i: float(window[i].price))
    lowest = float(window[min_idx].price)
    lowest_date = window[min_idx].date
    highest = max(prices)
    average = round(sum(prices) / len(prices), 2)

    change_amount = round(current - start, 2)
    change_percent = round((change_amount / start) * 100, 1) if start > 0 else 0.0

    if change_amount < 0:
        direction = "drop"
    elif change_amount > 0:
        direction = "rise"
    else:
        direction = "stable"

    summary = build_period_summary(
        days=days,
        current_price=current,
        average_price=average,
        change_percent=change_percent,
        direction=direction,
    )

    return window, PeriodStats(
        period=period,
        days=days,
        has_data=True,
        current_price=current,
        lowest_price=lowest,
        lowest_date=lowest_date,
        highest_price=highest,
        average_price=average,
        change_amount=change_amount,
        change_percent=change_percent,
        direction=direction,
        summary=summary,
    )


class PriceTrackerEngine:
    """Append-only price collector with deduplication and error isolation."""

    def __init__(self) -> None:
        self._appended: dict[str, list[PriceObservation]] = {}
        self._seen_keys: set[tuple[str, str, str, float]] = set()
        self._last_checked_by_product: dict[str, str] = {}
        self.last_run_at: str | None = None

    def append_observation(
        self,
        *,
        product_id: str,
        store_name: str,
        price: float,
        bucket: str,
        recorded_at: str,
        source_status: str = "ok",
    ) -> bool:
        """Append a new observation; never overwrite old ones and skip duplicates."""
        dedupe_key = (product_id, store_name, bucket, float(price))
        if dedupe_key in self._seen_keys:
            return False

        self._seen_keys.add(dedupe_key)
        obs = PriceObservation(
            product_id=product_id,
            store_name=store_name,
            price=float(price),
            recorded_at=recorded_at,
            bucket=bucket,
            source_status=source_status,
        )
        self._appended.setdefault(product_id, []).append(obs)
        return True

    def collect_prices(
        self,
        provider: PriceProvider,
        *,
        bucket: str | None = None,
    ) -> CollectionRunResult:
        """Run one collection pass across all products from the provider."""
        now = datetime.now(timezone.utc)
        now_iso = now.isoformat()
        active_bucket = bucket or now.strftime("%Y-%m-%d-%H")

        checked = 0
        appended = 0
        skipped_duplicates = 0
        unavailable = 0
        errors = 0
        error_messages: list[str] = []

        try:
            products = provider.search_products()
        except Exception as exc:
            self.last_run_at = now_iso
            return CollectionRunResult(
                checked=0,
                appended=0,
                skipped_duplicates=0,
                unavailable=0,
                errors=1,
                run_at=now_iso,
                error_messages=[f"Provider search failed: {exc}"],
            )

        for product in products:
            checked += 1
            try:
                quote = provider.get_current_price(product.id)
                self._last_checked_by_product[product.id] = now_iso
                if quote is None:
                    unavailable += 1
                    continue

                inserted = self.append_observation(
                    product_id=product.id,
                    store_name=quote.store_name,
                    price=quote.lowest_price_inr,
                    bucket=active_bucket,
                    recorded_at=now_iso,
                )
                if inserted:
                    appended += 1
                else:
                    skipped_duplicates += 1
            except Exception as exc:
                errors += 1
                error_messages.append(f"{product.id}: {exc}")

        self.last_run_at = now_iso
        return CollectionRunResult(
            checked=checked,
            appended=appended,
            skipped_duplicates=skipped_duplicates,
            unavailable=unavailable,
            errors=errors,
            run_at=now_iso,
            error_messages=error_messages,
        )

    def get_combined_history(
        self,
        product_id: str,
        base_history: list[PriceHistoryPoint],
    ) -> list[PriceHistoryPoint]:
        """Return base history plus any appended observations (never overwriting old ones)."""
        extra = [
            PriceHistoryPoint(
                date=obs.recorded_at[:10],
                price=obs.price,
                store_name=obs.store_name,
            )
            for obs in self._appended.get(product_id, [])
        ]
        # Avoid appending a synthetic duplicate if base_history already ends at the same price
        # and no price change occurred, while preserving all distinct appended observations.
        if len(extra) == 1 and base_history and base_history[-1].price == extra[0].price:
            return list(base_history)
        return [*base_history, *extra]

    def get_last_checked_at(self, product_id: str) -> str | None:
        """Return the latest check timestamp for a product."""
        return self._last_checked_by_product.get(product_id) or self.last_run_at
