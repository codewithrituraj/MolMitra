import { describe, expect, it } from "vitest";
import { calculatePriceDelta, formatINR, parseProductUrl } from "./format";

describe("formatINR", () => {
  it("formats Indian numbers with lakh and crore grouping", () => {
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR(999)).toBe("₹999");
    expect(formatINR(12499)).toBe("₹12,499");
    expect(formatINR(124999)).toBe("₹1,24,999");
    expect(formatINR(12345678)).toBe("₹1,23,45,678");
    expect(formatINR(-1500)).toBe("-₹1,500");
  });
});

describe("calculatePriceDelta", () => {
  it("detects price drops", () => {
    const delta = calculatePriceDelta(124999, 134900);
    expect(delta.direction).toBe("drop");
    expect(delta.amount).toBe(-9901);
    expect(delta.percent).toBe(-7.3);
  });

  it("detects price rises", () => {
    const delta = calculatePriceDelta(72999, 69999);
    expect(delta.direction).toBe("rise");
    expect(delta.amount).toBe(3000);
    expect(delta.percent).toBe(4.3);
  });

  it("detects unchanged price", () => {
    const delta = calculatePriceDelta(21499, 21499);
    expect(delta.direction).toBe("stable");
    expect(delta.amount).toBe(0);
    expect(delta.percent).toBe(0);
  });
});

describe("parseProductUrl", () => {
  it("rejects empty input", () => {
    const res = parseProductUrl("   ");
    expect(res.valid).toBe(false);
    expect(res.reason).toBeTruthy();
  });

  it("normalizes supported Indian store links", () => {
    const res = parseProductUrl("https://www.amazon.in/dp/B0DEMO?tag=ref");
    expect(res.valid).toBe(true);
    expect(res.supportedStore).toBe(true);
    expect(res.storeName).toBe("Amazon India");
    expect(res.normalizedUrl).toBe("https://www.amazon.in/dp/B0DEMO");
  });

  it("adds https when scheme is omitted", () => {
    const res = parseProductUrl("flipkart.com/item/p/123");
    expect(res.valid).toBe(true);
    expect(res.supportedStore).toBe(true);
    expect(res.storeName).toBe("Flipkart");
    expect(res.normalizedUrl).toBe("https://flipkart.com/item/p/123");
  });
});
