"""PriceProvider interface and shared product/price schemas."""

from abc import ABC, abstractmethod
from pydantic import BaseModel, Field


class StoreListingItem(BaseModel):
    """A store listing for a specific product variant."""

    store_name: str
    product_url: str
    current_price_inr: float
    mrp_inr: float
    shipping_cost_inr: float = 0.0
    effective_price_inr: float
    availability_status: str = "in_stock"
    is_demo_data: bool = True


class PriceHistoryPoint(BaseModel):
    """A single daily price history observation."""

    date: str
    price: float
    store_name: str | None = None


class ProductSummary(BaseModel):
    """Compact product card representation for Explore & search."""

    id: str
    name: str
    normalized_name: str
    brand: str
    model_number: str
    variant: str
    category: str
    lowest_price_inr: float
    lowest_store_name: str
    previous_price_inr: float
    lowest_price_90d: float
    highest_price_90d: float
    average_price_90d: float
    is_demo_data: bool = True


class ProductDetail(ProductSummary):
    """Full product details including store listings, 90d history, and specs."""

    specifications: dict[str, str] = Field(default_factory=dict)
    listings: list[StoreListingItem] = Field(default_factory=list)
    history: list[PriceHistoryPoint] = Field(default_factory=list)


class CurrentPriceQuote(BaseModel):
    """Current lowest price quote for a product."""

    product_id: str
    lowest_price_inr: float
    store_name: str
    currency: str = "INR"
    is_demo_data: bool = True


class PriceProvider(ABC):
    """Abstract interface for retrieving product and price data."""

    @abstractmethod
    def search_products(
        self,
        query: str = "",
        category: str = "All",
        sort_by: str = "relevance",
    ) -> list[ProductSummary]:
        """Search and filter products."""

    @abstractmethod
    def get_product_details(self, product_id: str) -> ProductDetail | None:
        """Fetch full product details including 90-day history and store listings."""

    @abstractmethod
    def get_current_price(self, product_id: str) -> CurrentPriceQuote | None:
        """Fetch the current lowest price quote for a product."""
