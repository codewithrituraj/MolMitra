import { describe, expect, it } from "vitest";
import { computeTargetPriceFromPercent, sortDropsFirst } from "./watchlist-api";

describe("computeTargetPriceFromPercent", () => {
  it("computes 5% and 10% target prices cleanly", () => {
    expect(computeTargetPriceFromPercent(100000, 5)).toBe(95000);
    expect(computeTargetPriceFromPercent(100000, 10)).toBe(90000);
    expect(computeTargetPriceFromPercent(0, 5)).toBe(0);
  });
});

describe("sortDropsFirst", () => {
  it("places price drops first, ordered by largest drop", () => {
    const items = [
      { id: "rise", direction: "rise" as const, change_percent: 4.0 },
      { id: "small-drop", direction: "drop" as const, change_percent: -2.0 },
      { id: "stable", direction: "stable" as const, change_percent: 0 },
      { id: "big-drop", direction: "drop" as const, change_percent: -8.5 },
    ];
    expect(sortDropsFirst(items).map((i) => i.id)).toEqual([
      "big-drop",
      "small-drop",
      "stable",
      "rise",
    ]);
  });
});
