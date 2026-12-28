"""Pure business logic for Indian price formatting, URL validation, and price stats."""

from dataclasses import dataclass
from urllib.parse import urlparse


SUPPORTED_STORES: dict[str, str] = {
    "amazon.in": "Amazon India",
    "www.amazon.in": "Amazon India",
    "flipkart.com": "Flipkart",
    "www.flipkart.com": "Flipkart",
    "croma.com": "Croma",
    "www.croma.com": "Croma",
    "reliancedigital.in": "Reliance Digital",
    "www.reliancedigital.in": "Reliance Digital",
    "tatacliq.com": "Tata CLiQ",
    "www.tatacliq.com": "Tata CLiQ",
    "myntra.com": "Myntra",
    "www.myntra.com": "Myntra",
}


@dataclass(frozen=True)
class ParsedProductUrl:
    """Validated product URL metadata (no network requests or scraping)."""

    valid: bool
    normalized_url: str
    hostname: str
    store_name: str
    supported_store: bool
    reason: str | None = None


@dataclass(frozen=True)
class PriceStats:
    """Summary statistics computed over a series of INR prices."""

    current_price: float
    lowest_price: float
    highest_price: float
    average_price: float
    change_amount: float
    change_percent: float
    direction: str  # "drop" | "rise" | "stable"


def format_inr(amount: float | int) -> str:
    """Format a number in Indian numbering style, e.g. 124999 -> '₹1,24,999'."""
    negative = amount < 0
    rounded = round(abs(float(amount)))
    digits = str(rounded)

    if len(digits) <= 3:
        formatted = digits
    else:
        last_three = digits[-3:]
        remaining = digits[:-3]
        groups: list[str] = []
        while len(remaining) > 2:
            groups.append(remaining[-2:])
            remaining = remaining[:-2]
        if remaining:
            groups.append(remaining)
        groups.reverse()
        formatted = ",".join(groups) + "," + last_three

    return f"-₹{formatted}" if negative else f"₹{formatted}"


def parse_product_url(raw_url: str) -> ParsedProductUrl:
    """Validate and classify a pasted product URL without fetching or scraping it."""
    candidate = raw_url.strip()
    if not candidate:
        return ParsedProductUrl(
            valid=False,
            normalized_url="",
            hostname="",
            store_name="Unknown",
            supported_store=False,
            reason="Please paste a product link.",
        )

    if "://" not in candidate:
        candidate = f"https://{candidate}"

    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        return ParsedProductUrl(
            valid=False,
            normalized_url="",
            hostname="",
            store_name="Unknown",
            supported_store=False,
            reason="Enter a valid http or https product link.",
        )

    hostname = (parsed.hostname or "").lower()
    if "." not in hostname:
        return ParsedProductUrl(
            valid=False,
            normalized_url="",
            hostname=hostname,
            store_name="Unknown",
            supported_store=False,
            reason="Enter a valid store domain (e.g. amazon.in or flipkart.com).",
        )

    store_name = SUPPORTED_STORES.get(hostname, hostname)
    supported_store = hostname in SUPPORTED_STORES
    clean_url = f"{parsed.scheme}://{parsed.netloc}{parsed.path}"

    return ParsedProductUrl(
        valid=True,
        normalized_url=clean_url,
        hostname=hostname,
        store_name=store_name,
        supported_store=supported_store,
        reason=None,
    )


def calculate_price_stats(prices: list[float]) -> PriceStats:
    """Compute min, max, average, and change vs previous price point."""
    if not prices:
        raise ValueError("prices must contain at least one entry")

    current = float(prices[-1])
    previous = float(prices[-2]) if len(prices) >= 2 else current
    lowest = min(float(p) for p in prices)
    highest = max(float(p) for p in prices)
    average = round(sum(float(p) for p in prices) / len(prices), 2)

    change_amount = round(current - previous, 2)
    if previous > 0:
        change_percent = round((change_amount / previous) * 100, 2)
    else:
        change_percent = 0.0

    if change_amount < 0:
        direction = "drop"
    elif change_amount > 0:
        direction = "rise"
    else:
        direction = "stable"

    return PriceStats(
        current_price=current,
        lowest_price=lowest,
        highest_price=highest,
        average_price=average,
        change_amount=change_amount,
        change_percent=change_percent,
        direction=direction,
    )
