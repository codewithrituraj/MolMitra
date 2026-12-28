import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { calculatePriceDelta, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

interface DealBadgeProps {
  currentPrice: number;
  referencePrice: number;
  showAmount?: boolean;
  className?: string;
}

/**
 * Displays price change direction using both icon + text + colour (never colour alone).
 * Green is used strictly for price drops; red is used strictly for price rises.
 */
export function DealBadge({
  currentPrice,
  referencePrice,
  showAmount = false,
  className,
}: DealBadgeProps) {
  const delta = calculatePriceDelta(currentPrice, referencePrice);

  if (delta.direction === "drop") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-[var(--price-drop-border)] bg-[var(--price-drop-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--price-drop)] tabular-nums",
          className
        )}
      >
        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          Drop {Math.abs(delta.percent)}%
          {showAmount ? ` (${formatINR(Math.abs(delta.amount))})` : ""}
        </span>
      </span>
    );
  }

  if (delta.direction === "rise") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-[var(--price-rise-border)] bg-[var(--price-rise-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--price-rise)] tabular-nums",
          className
        )}
      >
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          Rise {Math.abs(delta.percent)}%
          {showAmount ? ` (${formatINR(Math.abs(delta.amount))})` : ""}
        </span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--muted-foreground)]",
        className
      )}
    >
      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Unchanged</span>
    </span>
  );
}
