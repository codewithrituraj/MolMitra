"use client";

import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Minus,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { DealVerdict, DiscountCheck } from "@/lib/intelligence-api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface VerdictCardProps {
  verdict: DealVerdict;
  discountCheck: DiscountCheck;
  isDemoData?: boolean;
}

export function VerdictCard({
  verdict,
  discountCheck,
  isDemoData = true,
}: VerdictCardProps) {
  const [expanded, setExpanded] = useState(false);

  const isGood = verdict.label === "Great price" || verdict.label === "Good price";
  const isExpensive = verdict.label === "Relatively expensive";

  return (
    <section className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                isGood &&
                  "border-[var(--price-drop-border)] bg-[var(--price-drop-bg)] text-[var(--price-drop)]",
                isExpensive &&
                  "border-[var(--price-rise-border)] bg-[var(--price-rise-bg)] text-[var(--price-rise)]",
                !isGood &&
                  !isExpensive &&
                  "border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)]"
              )}
            >
              {isGood ? (
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : isExpensive ? (
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : verdict.label === "Not enough data" ? (
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{verdict.label}</span>
            </span>

            {isDemoData ? (
              <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                Demo data
              </span>
            ) : null}
          </div>

          <p className="text-sm leading-relaxed text-[var(--foreground)]">
            {verdict.reason}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <span>{expanded ? "Hide evidence" : "View evidence"}</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      {expanded ? (
        <div className="mt-4 space-y-4 border-t pt-4">
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--muted)] p-3.5 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-[var(--muted-foreground)]">Current</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {formatINR(verdict.evidence.current_price_inr)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--muted-foreground)]">90d Low</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {formatINR(verdict.evidence.lowest_price_90d)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--muted-foreground)]">90d Avg</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {formatINR(verdict.evidence.average_price_90d)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--muted-foreground)]">Observations</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {verdict.evidence.history_points_count} days
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold">MRP Discount Check:</span>
              <span className="rounded-full bg-[var(--muted)] px-2.5 py-0.5 text-xs font-medium">
                {discountCheck.verdict}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
              {discountCheck.explanation}
            </p>
          </div>

          <div className="rounded-xl border border-dashed p-3.5">
            <span className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary-soft-foreground)]">
              {verdict.trend_estimate.label}
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
              {verdict.trend_estimate.note}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
