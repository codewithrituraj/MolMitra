"use client";

import React from "react";
import { formatINR } from "@/lib/format";
import { computeTargetPriceFromPercent } from "@/lib/watchlist-api";
import { Button } from "@/components/ui/button";

interface TargetPriceEditorProps {
  idPrefix: string;
  currentPrice: number;
  value: number;
  onChange: (nextValue: number) => void;
}

export function TargetPriceEditor({
  idPrefix,
  currentPrice,
  value,
  onChange,
}: TargetPriceEditorProps) {
  const minPrice = Math.max(100, Math.round(currentPrice * 0.5));
  const maxPrice = Math.max(minPrice + 100, Math.round(currentPrice));
  const step = currentPrice >= 20000 ? 500 : 100;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-number`}
          className="text-xs font-medium text-[var(--muted-foreground)]"
        >
          Target price (₹)
        </label>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange(computeTargetPriceFromPercent(currentPrice, 5))}
          >
            5% off ({formatINR(computeTargetPriceFromPercent(currentPrice, 5))})
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange(computeTargetPriceFromPercent(currentPrice, 10))}
          >
            10% off ({formatINR(computeTargetPriceFromPercent(currentPrice, 10))})
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label="Target price slider"
          min={minPrice}
          max={maxPrice}
          step={step}
          value={Math.min(maxPrice, Math.max(minPrice, value || minPrice))}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-2 flex-1 cursor-pointer accent-[var(--primary)]"
        />
        <input
          id={`${idPrefix}-number`}
          type="number"
          min={1}
          step={100}
          value={value || ""}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-10 w-32 rounded-xl border bg-[var(--background)] px-3 text-sm font-semibold tabular-nums"
        />
      </div>
    </div>
  );
}
