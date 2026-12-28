import { describe, expect, it } from "vitest";
import {
  buildSearchSuggestions,
  formatLastChecked,
  ProductSummary,
} from "./products-api";

const SAMPLE_ITEMS: ProductSummary[] = [
  {
    id: "macbook-air-m3-16-512",
    name: "MacBook Air 13-inch M3 (16GB, 512GB)",
    normalized_name: "macbook air 13-inch m3 (16gb, 512gb)",
    brand: "Apple",
    model_number: "MRXV3HN/A",
    variant: "16GB / 512GB / Midnight",
    category: "Laptops",
    lowest_price_inr: 124999,
    lowest_store_name: "Amazon India (Demo)",
    previous_price_inr: 134900,
    lowest_price_90d: 119999,
    highest_price_90d: 139900,
    average_price_90d: 129450,
    is_demo_data: true,
  },
  {
    id: "sony-wh1000xm5",
    name: "Sony WH-1000XM5 Wireless ANC Headphones",
    normalized_name: "sony wh-1000xm5 wireless anc headphones",
    brand: "Sony",
    model_number: "WH1000XM5/B",
    variant: "Black",
    category: "Audio",
    lowest_price_inr: 24990,
    lowest_store_name: "Flipkart (Demo)",
    previous_price_inr: 27990,
    lowest_price_90d: 23490,
    highest_price_90d: 29990,
    average_price_90d: 26800,
    is_demo_data: true,
  },
];

describe("buildSearchSuggestions", () => {
  it("returns empty array for blank query", () => {
    expect(buildSearchSuggestions(SAMPLE_ITEMS, "   ")).toEqual([]);
  });

  it("matches across name, brand, model, or variant", () => {
    expect(buildSearchSuggestions(SAMPLE_ITEMS, "mrxv3")).toHaveLength(1);
    expect(buildSearchSuggestions(SAMPLE_ITEMS, "sony")).toHaveLength(1);
    expect(buildSearchSuggestions(SAMPLE_ITEMS, "midnight")).toHaveLength(1);
  });
});

describe("formatLastChecked", () => {
  it("handles missing or valid ISO timestamps", () => {
    expect(formatLastChecked(null)).toBe("Last checked: just now");
    expect(formatLastChecked("invalid-date")).toBe("Last checked: recently");
    expect(formatLastChecked("2026-12-29T03:00:00Z")).toContain("Last checked:");
  });
});
