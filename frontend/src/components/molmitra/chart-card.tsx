"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Clock } from "lucide-react";
import { PricePoint } from "@/lib/demo-data";
import { formatINR } from "@/lib/format";
import { DealBadge } from "./deal-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./states";

export type ChartPeriod = "7d" | "30d" | "90d";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  summaryText?: string;
  lastCheckedLabel?: string;
  currentPrice: number;
  previousPrice: number;
  lowestPrice: number;
  lowestDate?: string;
  averagePrice: number;
  highestPrice: number;
  data: PricePoint[];
  isDemoData?: boolean;
  activePeriod?: ChartPeriod;
  onPeriodChange?: (period: ChartPeriod) => void;
  loading?: boolean;
}

const PERIOD_OPTIONS: Array<{ value: ChartPeriod; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

export function ChartCard({
  title,
  subtitle,
  summaryText,
  lastCheckedLabel,
  currentPrice,
  previousPrice,
  lowestPrice,
  lowestDate,
  averagePrice,
  highestPrice,
  data,
  isDemoData = true,
  activePeriod,
  onPeriodChange,
  loading = false,
}: ChartCardProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  const lowestPoint = useMemo(() => {
    if (!data.length) return null;
    if (lowestDate) {
      const exact = data.find((d) => d.date === lowestDate);
      if (exact) return exact;
    }
    return data.reduce((min, pt) => (pt.price < min.price ? pt : min), data[0]);
  }, [data, lowestDate]);

  const periodLabel =
    activePeriod === "7d" ? "7-day" : activePeriod === "30d" ? "30-day" : "90-day";

  return (
    <section className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold sm:text-lg">{title}</h3>
            {isDemoData ? (
              <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                Demo data
              </span>
            ) : null}
          </div>
          {subtitle ? (
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {formatINR(currentPrice)}
          </span>
          <DealBadge
            currentPrice={currentPrice}
            referencePrice={previousPrice}
            showAmount
          />
        </div>
      </div>

      {/* Period Switch + Last Checked */}
      {(onPeriodChange || lastCheckedLabel) ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {onPeriodChange ? (
            <div className="flex gap-1.5" role="group" aria-label="Select price history period">
              {PERIOD_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={activePeriod === opt.value ? "default" : "outline"}
                  onClick={() => onPeriodChange(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          ) : <div />}

          {lastCheckedLabel ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lastCheckedLabel}</span>
            </span>
          ) : null}
        </div>
      ) : null}

      {/* One-sentence plain summary above the chart */}
      {summaryText ? (
        <p className="mt-3 rounded-xl bg-[var(--muted)] px-3.5 py-2.5 text-sm text-[var(--foreground)]">
          {summaryText}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-5 h-64 w-full animate-pulse rounded-xl bg-[var(--muted)]" />
      ) : data.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title="No price history available yet"
            description="Observations will appear here as soon as prices are collected."
          />
        </div>
      ) : (
        <div className="mt-5 h-64 w-full" aria-label={`Price history chart for ${title}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 14, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="molmitraIndigoFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(v: number) => formatINR(v)}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={78}
                domain={["dataMin - 2000", "dataMax + 2000"]}
              />
              <Tooltip
                formatter={(value: number) => [formatINR(value), "Price"]}
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "0.75rem",
                  color: "var(--card-foreground)",
                  fontSize: "0.875rem",
                  padding: "0.625rem 0.875rem",
                }}
              />
              <ReferenceLine
                y={averagePrice}
                stroke="var(--muted-foreground)"
                strokeDasharray="4 4"
                label={{
                  value: `Avg ${formatINR(averagePrice)}`,
                  position: "insideTopRight",
                  fill: "var(--muted-foreground)",
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke="var(--primary)"
                strokeWidth={2.5}
                fill="url(#molmitraIndigoFill)"
                isAnimationActive={!reducedMotion}
                animationDuration={350}
              />
              {lowestPoint ? (
                <ReferenceDot
                  x={lowestPoint.date}
                  y={lowestPoint.price}
                  r={5}
                  fill="var(--price-drop)"
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              ) : null}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t pt-4 text-xs sm:text-sm">
        <div>
          <dt className="text-[var(--muted-foreground)]">{periodLabel} low</dt>
          <dd className="mt-0.5 font-semibold text-[var(--price-drop)] tabular-nums">
            {data.length ? formatINR(lowestPrice) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--muted-foreground)]">{periodLabel} average</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {data.length ? formatINR(averagePrice) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--muted-foreground)]">{periodLabel} high</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {data.length ? formatINR(highestPrice) : "—"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
