"""DemoProvider with 25 electronics products across 2 demo stores and 90-day history."""

from datetime import date, timedelta
import math
from app.providers.base import (
    CurrentPriceQuote,
    PriceHistoryPoint,
    PriceProvider,
    ProductDetail,
    ProductSummary,
    StoreListingItem,
)
from app.services.pricing import calculate_price_stats


DEMO_STORES = ("Amazon India (Demo)", "Flipkart (Demo)")

# 25 distinct electronics products (including separate variants that are never merged)
_RAW_CATALOG: list[dict] = [
    {
        "id": "macbook-air-m3-16-512",
        "name": "MacBook Air 13-inch M3 (16GB, 512GB)",
        "brand": "Apple",
        "model_number": "MRXV3HN/A",
        "variant": "16GB / 512GB / Midnight",
        "category": "Laptops",
        "base_price": 124999,
        "mrp": 134900,
        "specs": {"Chip": "Apple M3", "Memory": "16GB Unified", "Storage": "512GB SSD", "Display": "13.6-inch Liquid Retina"},
    },
    {
        "id": "macbook-air-m3-8-256",
        "name": "MacBook Air 13-inch M3 (8GB, 256GB)",
        "brand": "Apple",
        "model_number": "MRXN3HN/A",
        "variant": "8GB / 256GB / Space Grey",
        "category": "Laptops",
        "base_price": 99990,
        "mrp": 114900,
        "specs": {"Chip": "Apple M3", "Memory": "8GB Unified", "Storage": "256GB SSD", "Display": "13.6-inch Liquid Retina"},
    },
    {
        "id": "asus-zenbook-14-oled",
        "name": "ASUS Zenbook 14 OLED (Core Ultra 7, 16GB, 1TB)",
        "brand": "ASUS",
        "model_number": "UX3405MA",
        "variant": "16GB / 1TB / Ponder Blue",
        "category": "Laptops",
        "base_price": 104990,
        "mrp": 122990,
        "specs": {"Processor": "Intel Core Ultra 7 155H", "Memory": "16GB LPDDR5X", "Storage": "1TB SSD", "Display": "14-inch 3K OLED 120Hz"},
    },
    {
        "id": "lenovo-loq-rtx4060",
        "name": "Lenovo LOQ 15 (Ryzen 7, 16GB, RTX 4060)",
        "brand": "Lenovo",
        "model_number": "15ARP9",
        "variant": "16GB / 512GB / RTX 4060",
        "category": "Laptops",
        "base_price": 86990,
        "mrp": 109990,
        "specs": {"Processor": "AMD Ryzen 7 7435HS", "GPU": "RTX 4060 8GB", "Memory": "16GB DDR5", "Display": "15.6-inch FHD 144Hz"},
    },
    {
        "id": "hp-pavilion-aero-13",
        "name": "HP Pavilion Aero 13 (Ryzen 7, 16GB, 512GB)",
        "brand": "HP",
        "model_number": "13-be2047AU",
        "variant": "16GB / 512GB / Natural Silver",
        "category": "Laptops",
        "base_price": 71990,
        "mrp": 86990,
        "specs": {"Processor": "AMD Ryzen 7 7735U", "Weight": "970g", "Memory": "16GB LPDDR5", "Storage": "512GB SSD"},
    },
    {
        "id": "iphone-16-128",
        "name": "Apple iPhone 16 (128GB)",
        "brand": "Apple",
        "model_number": "MYE73HN/A",
        "variant": "128GB / Ultramarine",
        "category": "Smartphones",
        "base_price": 73990,
        "mrp": 79900,
        "specs": {"Chip": "A18", "Storage": "128GB", "Display": "6.1-inch Super Retina XDR", "Camera": "48MP Fusion"},
    },
    {
        "id": "iphone-16-256",
        "name": "Apple iPhone 16 (256GB)",
        "brand": "Apple",
        "model_number": "MYEE3HN/A",
        "variant": "256GB / Black",
        "category": "Smartphones",
        "base_price": 83990,
        "mrp": 89900,
        "specs": {"Chip": "A18", "Storage": "256GB", "Display": "6.1-inch Super Retina XDR", "Camera": "48MP Fusion"},
    },
    {
        "id": "samsung-s24-128",
        "name": "Samsung Galaxy S24 5G (128GB)",
        "brand": "Samsung",
        "model_number": "SM-S921B",
        "variant": "8GB / 128GB / Onyx Black",
        "category": "Smartphones",
        "base_price": 62999,
        "mrp": 74999,
        "specs": {"Processor": "Exynos 2400", "Memory": "8GB", "Storage": "128GB", "Display": "6.2-inch Dynamic AMOLED 2X"},
    },
    {
        "id": "samsung-s24-256",
        "name": "Samsung Galaxy S24 5G (256GB)",
        "brand": "Samsung",
        "model_number": "SM-S921B-256",
        "variant": "8GB / 256GB / Cobalt Violet",
        "category": "Smartphones",
        "base_price": 72999,
        "mrp": 79999,
        "specs": {"Processor": "Exynos 2400", "Memory": "8GB", "Storage": "256GB", "Display": "6.2-inch Dynamic AMOLED 2X"},
    },
    {
        "id": "oneplus-13-256",
        "name": "OnePlus 13 5G (12GB, 256GB)",
        "brand": "OnePlus",
        "model_number": "CPH2649",
        "variant": "12GB / 256GB / Midnight Ocean",
        "category": "Smartphones",
        "base_price": 64999,
        "mrp": 69999,
        "specs": {"Processor": "Snapdragon 8 Elite", "Memory": "12GB", "Storage": "256GB", "Battery": "6000mAh"},
    },
    {
        "id": "pixel-9-256",
        "name": "Google Pixel 9 (12GB, 256GB)",
        "brand": "Google",
        "model_number": "G2YBB",
        "variant": "12GB / 256GB / Obsidian",
        "category": "Smartphones",
        "base_price": 74999,
        "mrp": 79999,
        "specs": {"Chip": "Google Tensor G4", "Memory": "12GB", "Storage": "256GB", "Display": "6.3-inch Actua OLED"},
    },
    {
        "id": "nothing-phone-2a-plus",
        "name": "Nothing Phone (2a) Plus (8GB, 256GB)",
        "brand": "Nothing",
        "model_number": "A142P",
        "variant": "8GB / 256GB / Grey",
        "category": "Smartphones",
        "base_price": 25999,
        "mrp": 29999,
        "specs": {"Processor": "Dimensity 7350 Pro", "Memory": "8GB", "Storage": "256GB", "Battery": "5000mAh"},
    },
    {
        "id": "sony-wh1000xm5",
        "name": "Sony WH-1000XM5 Wireless ANC Headphones",
        "brand": "Sony",
        "model_number": "WH1000XM5/B",
        "variant": "Black",
        "category": "Audio",
        "base_price": 24990,
        "mrp": 34990,
        "specs": {"Driver": "30mm", "ANC": "Dual Processor V1 + QN1", "Battery": "Up to 30 hours", "Bluetooth": "5.2 Multipoint"},
    },
    {
        "id": "bose-qc-ultra",
        "name": "Bose QuietComfort Ultra Headphones",
        "brand": "Bose",
        "model_number": "880066-0100",
        "variant": "Black",
        "category": "Audio",
        "base_price": 29900,
        "mrp": 35900,
        "specs": {"Audio": "Immersive Spatial Audio", "Battery": "24 hours", "Charging": "USB-C"},
    },
    {
        "id": "airpods-pro-2-usbc",
        "name": "Apple AirPods Pro (2nd Gen, USB-C)",
        "brand": "Apple",
        "model_number": "MTJV3HN/A",
        "variant": "USB-C MagSafe Case",
        "category": "Audio",
        "base_price": 20990,
        "mrp": 24900,
        "specs": {"Chip": "H2", "ANC": "Active Noise Cancellation", "Rating": "IP54"},
    },
    {
        "id": "sony-wf1000xm5",
        "name": "Sony WF-1000XM5 Wireless Earbuds",
        "brand": "Sony",
        "model_number": "WF1000XM5/S",
        "variant": "Silver",
        "category": "Audio",
        "base_price": 19990,
        "mrp": 24990,
        "specs": {"Driver": "8.4mm Dynamic Driver X", "Battery": "8h + 16h case", "Rating": "IPX4"},
    },
    {
        "id": "sennheiser-momentum-4",
        "name": "Sennheiser Momentum 4 Wireless",
        "brand": "Sennheiser",
        "model_number": "M4AEBT",
        "variant": "Graphite",
        "category": "Audio",
        "base_price": 22990,
        "mrp": 34990,
        "specs": {"Driver": "42mm Transducer", "Battery": "60 hours", "Codecs": "aptX Adaptive"},
    },
    {
        "id": "lg-ultragear-27gr75q",
        "name": "LG UltraGear 27-inch QHD 165Hz IPS Monitor",
        "brand": "LG",
        "model_number": "27GR75Q-B",
        "variant": "27-inch / QHD / 165Hz",
        "category": "Displays",
        "base_price": 21499,
        "mrp": 29999,
        "specs": {"Resolution": "2560 x 1440", "Refresh Rate": "165Hz", "Panel": "IPS 1ms", "Sync": "G-Sync & FreeSync"},
    },
    {
        "id": "dell-u2723qe-4k",
        "name": "Dell UltraSharp 27-inch 4K USB-C Hub Monitor",
        "brand": "Dell",
        "model_number": "U2723QE",
        "variant": "27-inch / 4K / 90W USB-C",
        "category": "Displays",
        "base_price": 46990,
        "mrp": 58990,
        "specs": {"Resolution": "3840 x 2160", "Panel": "IPS Black", "Power Delivery": "90W USB-C"},
    },
    {
        "id": "samsung-odyssey-g5-32",
        "name": "Samsung Odyssey G5 32-inch QHD Curved Monitor",
        "brand": "Samsung",
        "model_number": "LS32CG550EWXXL",
        "variant": "32-inch / QHD / 165Hz",
        "category": "Displays",
        "base_price": 23999,
        "mrp": 34900,
        "specs": {"Resolution": "2560 x 1440", "Curvature": "1000R", "Refresh Rate": "165Hz"},
    },
    {
        "id": "ipad-air-m2-11-128",
        "name": "Apple iPad Air 11-inch M2 (Wi-Fi, 128GB)",
        "brand": "Apple",
        "model_number": "MUWC3HN/A",
        "variant": "11-inch / 128GB / Space Grey",
        "category": "Tablets",
        "base_price": 56990,
        "mrp": 59900,
        "specs": {"Chip": "Apple M2", "Storage": "128GB", "Display": "11-inch Liquid Retina"},
    },
    {
        "id": "samsung-tab-s9-fe",
        "name": "Samsung Galaxy Tab S9 FE (6GB, 128GB, Wi-Fi)",
        "brand": "Samsung",
        "model_number": "SM-X510",
        "variant": "6GB / 128GB / Mint",
        "category": "Tablets",
        "base_price": 32999,
        "mrp": 44999,
        "specs": {"Display": "10.9-inch 90Hz", "Stylus": "S Pen Included", "Rating": "IP68"},
    },
    {
        "id": "apple-watch-s10-46",
        "name": "Apple Watch Series 10 GPS (46mm)",
        "brand": "Apple",
        "model_number": "MWWQ3HN/A",
        "variant": "46mm / Jet Black Aluminium",
        "category": "Wearables",
        "base_price": 45900,
        "mrp": 49900,
        "specs": {"Case": "46mm Aluminium", "Chip": "S10 SiP", "Water Resistance": "50m"},
    },
    {
        "id": "garmin-forerunner-265",
        "name": "Garmin Forerunner 265 GPS Running Smartwatch",
        "brand": "Garmin",
        "model_number": "010-02810-00",
        "variant": "46mm / Black",
        "category": "Wearables",
        "base_price": 43990,
        "mrp": 50490,
        "specs": {"Display": "1.3-inch AMOLED", "Battery": "Up to 13 days", "GPS": "Multi-band GNSS"},
    },
    {
        "id": "samsung-t7-shield-2tb",
        "name": "Samsung T7 Shield 2TB Portable SSD",
        "brand": "Samsung",
        "model_number": "MU-PE2T0S/WW",
        "variant": "2TB / Black",
        "category": "Accessories",
        "base_price": 15999,
        "mrp": 21999,
        "specs": {"Capacity": "2TB", "Speed": "Up to 1050 MB/s", "Rating": "IP65 Rugged"},
    },
]


def _generate_90_day_history(
    product_index: int,
    base_price: float,
    mrp: float,
    store_name: str,
) -> list[PriceHistoryPoint]:
    """Generate deterministic 90-day daily price history ending today."""
    today = date(2026, 12, 29)
    points: list[PriceHistoryPoint] = []
    step_unit = 500 if base_price >= 40000 else 100

    for day_offset in range(89, -1, -1):
        d = today - timedelta(days=day_offset)
        wave = math.sin((89 - day_offset + product_index * 7) / 9.5)
        drift = ((day_offset % 15) - 7) * 0.004
        raw = base_price * (1.03 + 0.05 * wave + drift)
        rounded = round(raw / step_unit) * step_unit
        clamped = max(round(base_price * 0.88), min(mrp, rounded))
        if day_offset == 0:
            clamped = base_price
        points.append(
            PriceHistoryPoint(
                date=d.strftime("%d %b"),
                price=float(clamped),
                store_name=store_name,
            )
        )
    return points


class DemoProvider(PriceProvider):
    """In-memory DemoProvider serving 25 electronics products across 2 demo stores."""

    def __init__(self) -> None:
        self._products: dict[str, ProductDetail] = {}
        self._build_catalog()

    def _build_catalog(self) -> None:
        for idx, item in enumerate(_RAW_CATALOG):
            base = float(item["base_price"])
            mrp = float(item["mrp"])
            # Alternate which demo store has the slightly lower price
            amazon_price = base if idx % 2 == 0 else base + (1000 if base >= 30000 else 300)
            flipkart_price = base + (1000 if base >= 30000 else 300) if idx % 2 == 0 else base

            listings = [
                StoreListingItem(
                    store_name=DEMO_STORES[0],
                    product_url=f"https://www.amazon.in/dp/demo-{item['id']}",
                    current_price_inr=amazon_price,
                    mrp_inr=mrp,
                    shipping_cost_inr=0.0,
                    effective_price_inr=amazon_price,
                    availability_status="in_stock",
                    is_demo_data=True,
                ),
                StoreListingItem(
                    store_name=DEMO_STORES[1],
                    product_url=f"https://www.flipkart.com/demo-{item['id']}",
                    current_price_inr=flipkart_price,
                    mrp_inr=mrp,
                    shipping_cost_inr=0.0,
                    effective_price_inr=flipkart_price,
                    availability_status="in_stock",
                    is_demo_data=True,
                ),
            ]
            best_listing = min(listings, key=lambda l: l.effective_price_inr)
            history = _generate_90_day_history(
                idx,
                best_listing.effective_price_inr,
                mrp,
                best_listing.store_name,
            )
            stats = calculate_price_stats([pt.price for pt in history])
            previous_price = history[-2].price if len(history) >= 2 else stats.current_price

            self._products[item["id"]] = ProductDetail(
                id=item["id"],
                name=item["name"],
                normalized_name=item["name"].lower().strip(),
                brand=item["brand"],
                model_number=item["model_number"],
                variant=item["variant"],
                category=item["category"],
                lowest_price_inr=best_listing.effective_price_inr,
                lowest_store_name=best_listing.store_name,
                previous_price_inr=previous_price,
                lowest_price_90d=stats.lowest_price,
                highest_price_90d=stats.highest_price,
                average_price_90d=stats.average_price,
                is_demo_data=True,
                specifications=item["specs"],
                listings=listings,
                history=history,
            )

    def add_admin_product(self, product: ProductDetail) -> ProductDetail:
        """Register an admin-created product without merging different variants."""
        self._products[product.id] = product
        return product

    def search_products(
        self,
        query: str = "",
        category: str = "All",
        sort_by: str = "relevance",
    ) -> list[ProductSummary]:
        q = query.strip().lower()
        cat = category.strip()

        results: list[ProductDetail] = []
        for p in self._products.values():
            if cat and cat.lower() != "all" and p.category.lower() != cat.lower():
                continue
            if q:
                haystack = f"{p.name} {p.brand} {p.model_number} {p.variant} {p.category} {p.lowest_store_name}".lower()
                if q not in haystack:
                    continue
            results.append(p)

        if sort_by == "price_asc":
            results.sort(key=lambda p: p.lowest_price_inr)
        elif sort_by == "price_desc":
            results.sort(key=lambda p: p.lowest_price_inr, reverse=True)
        elif sort_by == "drop_desc":
            results.sort(
                key=lambda p: (
                    (p.previous_price_inr - p.lowest_price_inr) / p.previous_price_inr
                    if p.previous_price_inr > 0
                    else 0.0
                ),
                reverse=True,
            )

        return [
            ProductSummary(
                id=p.id,
                name=p.name,
                normalized_name=p.normalized_name,
                brand=p.brand,
                model_number=p.model_number,
                variant=p.variant,
                category=p.category,
                lowest_price_inr=p.lowest_price_inr,
                lowest_store_name=p.lowest_store_name,
                previous_price_inr=p.previous_price_inr,
                lowest_price_90d=p.lowest_price_90d,
                highest_price_90d=p.highest_price_90d,
                average_price_90d=p.average_price_90d,
                is_demo_data=p.is_demo_data,
            )
            for p in results
        ]

    def get_product_details(self, product_id: str) -> ProductDetail | None:
        return self._products.get(product_id)

    def get_current_price(self, product_id: str) -> CurrentPriceQuote | None:
        p = self._products.get(product_id)
        if not p:
            return None
        return CurrentPriceQuote(
            product_id=p.id,
            lowest_price_inr=p.lowest_price_inr,
            store_name=p.lowest_store_name,
            currency="INR",
            is_demo_data=p.is_demo_data,
        )
