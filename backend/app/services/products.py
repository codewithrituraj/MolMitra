"""Product catalogue & private pending-listing services for Molmitra Phase 3."""

from datetime import datetime, timezone
import re
from uuid import uuid4
from pydantic import BaseModel, Field

from app.auth.supabase import AuthenticatedUser
from app.config import Settings
from app.providers.base import ProductDetail, StoreListingItem
from app.providers.demo_provider import DemoProvider
from app.services.pricing import parse_product_url


def build_variant_key(
    normalized_name: str,
    brand: str,
    model_number: str,
    variant: str,
) -> tuple[str, str, str, str]:
    """Build a strict identity key that never merges different variants."""
    return (
        normalized_name.strip().lower(),
        brand.strip().lower(),
        model_number.strip().lower(),
        variant.strip().lower(),
    )


def slugify_product_id(name: str, variant: str) -> str:
    """Create a URL-safe ID preserving variant distinction."""
    raw = f"{name}-{variant}".lower()
    slug = re.sub(r"[^a-z0-9]+", "-", raw).strip("-")
    return slug or f"product-{uuid4().hex[:8]}"


def is_admin_user(user: AuthenticatedUser, settings: Settings) -> bool:
    """Return True only when the authenticated user is an admin."""
    return user.role.lower() == "admin" or user.id in settings.admin_user_id_set


class AdminCreateProductRequest(BaseModel):
    """Payload for admins adding a product variant to the shared catalogue."""

    name: str = Field(min_length=2, max_length=200)
    brand: str = Field(min_length=1, max_length=80)
    model_number: str = Field(default="", max_length=80)
    variant: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=2, max_length=60)
    store_name: str = Field(default="Amazon India (Demo)", max_length=80)
    product_url: str
    selling_price_inr: float = Field(gt=0)
    mrp_inr: float = Field(gt=0)
    specifications: dict[str, str] = Field(default_factory=dict)


class TrackProductRequest(BaseModel):
    """Payload for users submitting a pasted product URL + manual details (no scraping)."""

    url: str
    product_name: str = Field(min_length=2, max_length=200)
    brand: str = Field(default="", max_length=80)
    model_number: str = Field(default="", max_length=80)
    variant: str = Field(default="", max_length=120)
    category: str = Field(default="Electronics", max_length=60)
    entered_price_inr: float | None = Field(default=None, gt=0)
    notes: str = Field(default="", max_length=500)


class PendingListing(BaseModel):
    """Private pending submission created by a user until admin approval."""

    id: str
    user_id: str
    product_url: str
    normalized_url: str
    store_name: str
    product_name: str
    brand: str
    model_number: str
    variant: str
    category: str
    entered_price_inr: float | None = None
    notes: str = ""
    status: str = "pending"
    created_at: str


class PendingListingStore:
    """In-memory store for private user submissions (scoped strictly by user_id)."""

    def __init__(self) -> None:
        self._items: list[PendingListing] = []

    def create_submission(self, user_id: str, req: TrackProductRequest) -> PendingListing:
        """Validate pasted URL without scraping and save as a private pending listing."""
        parsed = parse_product_url(req.url)
        if not parsed.valid:
            raise ValueError(parsed.reason or "Invalid product URL.")

        item = PendingListing(
            id=f"pending-{uuid4().hex[:10]}",
            user_id=user_id,
            product_url=req.url.strip(),
            normalized_url=parsed.normalized_url,
            store_name=parsed.store_name,
            product_name=req.product_name.strip(),
            brand=req.brand.strip(),
            model_number=req.model_number.strip(),
            variant=req.variant.strip(),
            category=req.category.strip() or "Electronics",
            entered_price_inr=req.entered_price_inr,
            notes=req.notes.strip(),
            status="pending",
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        self._items.insert(0, item)
        return item

    def list_for_user(self, user_id: str) -> list[PendingListing]:
        """Return only the authenticated user's own pending submissions."""
        return [item for item in self._items if item.user_id == user_id]


def create_admin_product(
    provider: DemoProvider,
    req: AdminCreateProductRequest,
) -> ProductDetail:
    """Create a product in the shared catalogue without merging different variants."""
    parsed = parse_product_url(req.product_url)
    if not parsed.valid:
        raise ValueError(parsed.reason or "Invalid product URL.")

    normalized_name = req.name.strip().lower()
    target_key = build_variant_key(normalized_name, req.brand, req.model_number, req.variant)

    for existing in provider._products.values():
        existing_key = build_variant_key(
            existing.normalized_name,
            existing.brand,
            existing.model_number,
            existing.variant,
        )
        if existing_key == target_key:
            raise FileExistsError("This exact product variant already exists in the catalogue.")

    product_id = slugify_product_id(req.name, req.variant)
    listing = StoreListingItem(
        store_name=req.store_name.strip(),
        product_url=parsed.normalized_url,
        current_price_inr=req.selling_price_inr,
        mrp_inr=max(req.mrp_inr, req.selling_price_inr),
        shipping_cost_inr=0.0,
        effective_price_inr=req.selling_price_inr,
        availability_status="in_stock",
        is_demo_data=False,
    )
    product = ProductDetail(
        id=product_id,
        name=req.name.strip(),
        normalized_name=normalized_name,
        brand=req.brand.strip(),
        model_number=req.model_number.strip(),
        variant=req.variant.strip(),
        category=req.category.strip(),
        lowest_price_inr=req.selling_price_inr,
        lowest_store_name=listing.store_name,
        previous_price_inr=req.selling_price_inr,
        lowest_price_90d=req.selling_price_inr,
        highest_price_90d=req.selling_price_inr,
        average_price_90d=req.selling_price_inr,
        is_demo_data=False,
        specifications=req.specifications,
        listings=[listing],
        history=[],
    )
    return provider.add_admin_product(product)
