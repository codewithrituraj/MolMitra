"""Phase 7 Price Intelligence & Ask Molmitra API routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.auth.supabase import AuthenticatedUser, get_current_user
from app.config import Settings, get_settings
from app.providers.base import PriceProvider
from app.routers.products import get_price_provider, get_tracker_engine
from app.services.intelligence import (
    AskMolmitraResponse,
    ProductIntelligenceResponse,
    SlidingWindowRateLimiter,
    ask_molmitra_llm,
    check_mrp_discount,
    evaluate_deal_verdict,
    find_cheaper_alternatives,
)
from app.services.tracker import PriceTrackerEngine

router = APIRouter(prefix="/api/products", tags=["intelligence"])

_rate_limiter = SlidingWindowRateLimiter()


def get_rate_limiter() -> SlidingWindowRateLimiter:
    """Return shared Ask Molmitra rate limiter."""
    return _rate_limiter


class AskMolmitraRequest(BaseModel):
    """Question payload for Ask Molmitra."""

    question: str = Field(min_length=2, max_length=400)


def _compute_intelligence(
    product_id: str,
    provider: PriceProvider,
    tracker: PriceTrackerEngine,
    settings: Settings,
) -> tuple:
    product = provider.get_product_details(product_id)
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )
    history = tracker.get_combined_history(product.id, product.history)
    verdict = evaluate_deal_verdict(product, history, settings)
    discount_check = check_mrp_discount(product)
    alternatives = find_cheaper_alternatives(product, provider)
    intel = ProductIntelligenceResponse(
        product_id=product.id,
        verdict=verdict,
        discount_check=discount_check,
        alternatives=alternatives,
        is_demo_data=product.is_demo_data,
    )
    return product, intel


@router.get("/{product_id}/intelligence", response_model=ProductIntelligenceResponse)
def get_product_intelligence(
    product_id: str,
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
    settings: Settings = Depends(get_settings),
) -> ProductIntelligenceResponse:
    """Return deal verdict, MRP discount check, trend estimate, and cheaper alternatives."""
    _, intel = _compute_intelligence(product_id, provider, tracker, settings)
    return intel


@router.post("/{product_id}/ask", response_model=AskMolmitraResponse)
def ask_molmitra(
    product_id: str,
    payload: AskMolmitraRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    provider: PriceProvider = Depends(get_price_provider),
    tracker: PriceTrackerEngine = Depends(get_tracker_engine),
    settings: Settings = Depends(get_settings),
    limiter: SlidingWindowRateLimiter = Depends(get_rate_limiter),
) -> AskMolmitraResponse:
    """Rate-limited Gemini assistant answering strictly from stored Molmitra data."""
    if not limiter.allow(user.id, settings.ask_molmitra_rate_limit_per_minute):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many questions right now. Please wait a minute before asking again.",
        )

    product, intel = _compute_intelligence(product_id, provider, tracker, settings)
    return ask_molmitra_llm(
        question=payload.question.strip(),
        product=product,
        intel=intel,
        settings=settings,
    )
