"""Phase 7 Price Intelligence: rule-based verdicts, MRP check, alternatives, & Ask Molmitra."""

from collections import defaultdict, deque
import time
import httpx
from pydantic import BaseModel, Field

from app.config import Settings
from app.providers.base import PriceHistoryPoint, PriceProvider, ProductDetail
from app.services.pricing import format_inr
from app.services.tracker import calculate_period_stats


class DealEvidence(BaseModel):
    """Supporting numbers shown when user taps 'View evidence'."""

    current_price_inr: float
    lowest_price_90d: float
    average_price_90d: float
    highest_price_90d: float
    diff_vs_avg_pct: float
    history_points_count: int


class TrendEstimate(BaseModel):
    """Explicitly labeled estimate derived from recent recorded observations."""

    label: str = "Estimate"
    direction: str  # "drop" | "rise" | "stable"
    note: str
    is_estimate: bool = True


class DealVerdict(BaseModel):
    """Rule-based deal label and plain-language explanation."""

    label: str  # Great price | Good price | Average price | Relatively expensive | Not enough data
    reason: str
    evidence: DealEvidence
    trend_estimate: TrendEstimate


class DiscountCheck(BaseModel):
    """Comparison between claimed MRP discount and recorded 90-day prices."""

    mrp_inr: float
    current_price_inr: float
    claimed_discount_pct: float
    actual_vs_avg_pct: float
    verdict: str  # "Genuine discount" | "Typical price" | "Inflated MRP claim"
    explanation: str


class CheaperAlternative(BaseModel):
    """A cheaper product in the same category with similar specifications."""

    id: str
    name: str
    brand: str
    variant: str
    lowest_price_inr: float
    lowest_store_name: str
    savings_inr: float
    shared_specs: list[str] = Field(default_factory=list)
    is_demo_data: bool = True


class ProductIntelligenceResponse(BaseModel):
    """Combined Phase 7 price intelligence payload."""

    product_id: str
    verdict: DealVerdict
    discount_check: DiscountCheck
    alternatives: list[CheaperAlternative] = Field(default_factory=list)
    is_demo_data: bool = True


class AskMolmitraResponse(BaseModel):
    """Grounded answer from Ask Molmitra."""

    answer: str
    grounded_on_stored_data: bool = True
    used_gemini: bool = False
    is_demo_data: bool = True


def evaluate_deal_verdict(
    product: ProductDetail,
    history: list[PriceHistoryPoint],
    settings: Settings,
) -> DealVerdict:
    """Compute a rule-based deal label with configurable thresholds."""
    current = float(product.lowest_price_inr)
    points_count = len(history)

    if points_count < settings.min_history_days_for_verdict:
        evidence = DealEvidence(
            current_price_inr=current,
            lowest_price_90d=product.lowest_price_90d,
            average_price_90d=product.average_price_90d,
            highest_price_90d=product.highest_price_90d,
            diff_vs_avg_pct=0.0,
            history_points_count=points_count,
        )
        return DealVerdict(
            label="Not enough data",
            reason=(
                f"Only {points_count} price observation(s) recorded so far "
                f"(need at least {settings.min_history_days_for_verdict} days for a reliable verdict)."
            ),
            evidence=evidence,
            trend_estimate=TrendEstimate(
                direction="stable",
                note="Estimate unavailable until at least 14 days of price history are recorded.",
            ),
        )

    avg_90 = float(product.average_price_90d)
    low_90 = float(product.lowest_price_90d)
    diff_pct = round(((current - avg_90) / avg_90) * 100, 1) if avg_90 > 0 else 0.0
    below_avg_pct = -diff_pct

    near_90d_low = low_90 > 0 and ((current - low_90) / low_90) * 100 <= 2.0

    if below_avg_pct >= settings.deal_great_below_avg_pct or near_90d_low:
        label = "Great price"
        reason = (
            f"At {format_inr(current)}, this is {abs(diff_pct)}% below its 90-day average "
            f"of {format_inr(avg_90)} and close to its 90-day low ({format_inr(low_90)})."
        )
    elif below_avg_pct >= settings.deal_good_below_avg_pct:
        label = "Good price"
        reason = (
            f"At {format_inr(current)}, this is {abs(diff_pct)}% below its 90-day average "
            f"of {format_inr(avg_90)}."
        )
    elif diff_pct >= settings.deal_expensive_above_avg_pct:
        label = "Relatively expensive"
        reason = (
            f"At {format_inr(current)}, this is {abs(diff_pct)}% above its 90-day average "
            f"of {format_inr(avg_90)}."
        )
    else:
        label = "Average price"
        reason = (
            f"At {format_inr(current)}, this is within {abs(diff_pct)}% of its 90-day average "
            f"({format_inr(avg_90)})."
        )

    _, stats_7d = calculate_period_stats(history, period="7d")
    if stats_7d.direction == "drop":
        trend_note = (
            f"Estimate: recent 7-day observations point downward "
            f"({abs(stats_7d.change_percent)}% lower than 7 days ago). Future prices are not guaranteed."
        )
    elif stats_7d.direction == "rise":
        trend_note = (
            f"Estimate: recent 7-day observations point upward "
            f"({abs(stats_7d.change_percent)}% higher than 7 days ago). Future prices are not guaranteed."
        )
    else:
        trend_note = "Estimate: recent 7-day observations are steady. Future prices are not guaranteed."

    return DealVerdict(
        label=label,
        reason=reason,
        evidence=DealEvidence(
            current_price_inr=current,
            lowest_price_90d=low_90,
            average_price_90d=avg_90,
            highest_price_90d=product.highest_price_90d,
            diff_vs_avg_pct=diff_pct,
            history_points_count=points_count,
        ),
        trend_estimate=TrendEstimate(
            direction=stats_7d.direction,
            note=trend_note,
        ),
    )


def check_mrp_discount(product: ProductDetail) -> DiscountCheck:
    """Compare claimed MRP discount against recorded 90-day average price."""
    current = float(product.lowest_price_inr)
    mrp = float(product.listings[0].mrp_inr) if product.listings else current
    avg_90 = float(product.average_price_90d)

    claimed_pct = round(((mrp - current) / mrp) * 100, 1) if mrp > 0 else 0.0
    actual_vs_avg_pct = (
        round(((avg_90 - current) / avg_90) * 100, 1) if avg_90 > 0 else 0.0
    )

    if current > avg_90 and claimed_pct >= 10.0:
        verdict = "Inflated MRP claim"
        explanation = (
            f"The store claims {claimed_pct}% off MRP ({format_inr(mrp)}), "
            f"but today's price is actually {abs(actual_vs_avg_pct)}% higher than "
            f"the recorded 90-day average ({format_inr(avg_90)})."
        )
    elif actual_vs_avg_pct >= 3.0:
        verdict = "Genuine discount"
        explanation = (
            f"Claimed {claimed_pct}% off MRP ({format_inr(mrp)}), and it is genuinely "
            f"{actual_vs_avg_pct}% below the 90-day average of {format_inr(avg_90)}."
        )
    else:
        verdict = "Typical price"
        explanation = (
            f"Listed at {claimed_pct}% off MRP ({format_inr(mrp)}), which matches "
            f"its usual 90-day average around {format_inr(avg_90)}."
        )

    return DiscountCheck(
        mrp_inr=mrp,
        current_price_inr=current,
        claimed_discount_pct=claimed_pct,
        actual_vs_avg_pct=actual_vs_avg_pct,
        verdict=verdict,
        explanation=explanation,
    )


def find_cheaper_alternatives(
    product: ProductDetail,
    provider: PriceProvider,
    limit: int = 3,
) -> list[CheaperAlternative]:
    """Suggest cheaper products in the same category with overlapping specifications."""
    candidates = provider.search_products(category=product.category)
    target_specs = {k.lower(): v.lower() for k, v in product.specifications.items()}
    scored: list[tuple[int, float, CheaperAlternative]] = []

    for cand in candidates:
        if cand.id == product.id:
            continue
        if cand.lowest_price_inr >= product.lowest_price_inr:
            continue

        detail = provider.get_product_details(cand.id)
        shared: list[str] = []
        score = 0
        if detail:
            for k, v in detail.specifications.items():
                if k.lower() in target_specs:
                    score += 1
                    if target_specs[k.lower()] == v.lower():
                        score += 2
                        shared.append(f"{k}: {v}")
                    else:
                        shared.append(f"{k}: {v}")

        savings = round(product.lowest_price_inr - cand.lowest_price_inr, 2)
        alt = CheaperAlternative(
            id=cand.id,
            name=cand.name,
            brand=cand.brand,
            variant=cand.variant,
            lowest_price_inr=cand.lowest_price_inr,
            lowest_store_name=cand.lowest_store_name,
            savings_inr=savings,
            shared_specs=shared[:3],
            is_demo_data=cand.is_demo_data,
        )
        scored.append((score, savings, alt))

    scored.sort(key=lambda row: (row[0], row[1]), reverse=True)
    return [row[2] for row in scored[:limit]]


class SlidingWindowRateLimiter:
    """In-memory per-user sliding-window rate limiter (60s window)."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, user_id: str, limit_per_minute: int) -> bool:
        now = time.monotonic()
        window = self._hits[user_id]
        while window and now - window[0] > 60.0:
            window.popleft()
        if len(window) >= limit_per_minute:
            return False
        window.append(now)
        return True


def build_grounded_fallback_answer(
    question: str,
    product: ProductDetail,
    intel: ProductIntelligenceResponse,
) -> str:
    """Deterministic answer strictly from stored data when GEMINI_API_KEY is not set."""
    q = question.lower()
    if "discount" in q or "mrp" in q:
        return intel.discount_check.explanation
    if "alternative" in q or "cheaper" in q:
        if not intel.alternatives:
            return f"No cheaper alternatives are currently stored in {product.category}."
        top = intel.alternatives[0]
        return (
            f"Based on stored data, {top.name} ({top.variant}) is {format_inr(top.lowest_price_inr)} "
            f"at {top.lowest_store_name}, saving {format_inr(top.savings_inr)}."
        )
    if "trend" in q or "wait" in q or "drop" in q:
        return f"{intel.verdict.reason} {intel.verdict.trend_estimate.note}"
    return (
        f"{intel.verdict.label}: {intel.verdict.reason} "
        f"{intel.discount_check.explanation}"
    )


def ask_molmitra_llm(
    *,
    question: str,
    product: ProductDetail,
    intel: ProductIntelligenceResponse,
    settings: Settings,
) -> AskMolmitraResponse:
    """Call Gemini from the backend only, strictly grounded on stored product data."""
    if not settings.gemini_api_key:
        return AskMolmitraResponse(
            answer=build_grounded_fallback_answer(question, product, intel),
            grounded_on_stored_data=True,
            used_gemini=False,
            is_demo_data=product.is_demo_data,
        )

    alt_lines = [
        f"- {a.name} ({a.variant}): {format_inr(a.lowest_price_inr)} at {a.lowest_store_name}"
        for a in intel.alternatives
    ]
    context = (
        f"Product: {product.name} ({product.variant})\n"
        f"Store: {product.lowest_store_name}\n"
        f"Current lowest price: {format_inr(product.lowest_price_inr)}\n"
        f"90-day low: {format_inr(product.lowest_price_90d)}, "
        f"90-day average: {format_inr(product.average_price_90d)}, "
        f"90-day high: {format_inr(product.highest_price_90d)}\n"
        f"Verdict: {intel.verdict.label} — {intel.verdict.reason}\n"
        f"MRP check: {intel.discount_check.verdict} — {intel.discount_check.explanation}\n"
        f"Trend estimate: {intel.verdict.trend_estimate.note}\n"
        f"Cheaper alternatives:\n" + ("\n".join(alt_lines) if alt_lines else "None")
    )

    system_instruction = (
        "You are Molmitra, a calm Indian consumer price assistant. "
        "Answer ONLY using the stored data provided below. "
        "Never invent prices, stores, specs, or future price predictions. "
        "If referencing the trend, clearly call it an estimate. Keep answers concise (2-4 sentences)."
    )

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
    )
    payload = {
        "contents": [
            {
                "role": "user",
                "parts": [{"text": f"{system_instruction}\n\nSTORED DATA:\n{context}\n\nUSER QUESTION: {question}"}],
            }
        ],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 250},
    }

    try:
        resp = httpx.post(url, json=payload, timeout=15.0)
        resp.raise_for_status()
        data = resp.json()
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
            .strip()
        )
        if text:
            return AskMolmitraResponse(
                answer=text,
                grounded_on_stored_data=True,
                used_gemini=True,
                is_demo_data=product.is_demo_data,
            )
    except Exception:
        pass

    return AskMolmitraResponse(
        answer=build_grounded_fallback_answer(question, product, intel),
        grounded_on_stored_data=True,
        used_gemini=False,
        is_demo_data=product.is_demo_data,
    )
