"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PricePoint } from "@/lib/demo-data";
import { formatINR } from "@/lib/format";
import { DealBadge } from "./deal-badge";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  currentPrice: number;
  previousPrice: number;
  lowestPrice: number;
  averagePrice: number;
  highestPrice: number;
  data: PricePoint[];
  isDemoData?: boolean;
}

export function ChartCard({
  title,
  subtitle,
  currentPrice,
  previousPrice,
  lowestPrice,
  averagePrice,
  highestPrice,
  data,
  isDemoData = true,
}: ChartCardProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  return (
    <section className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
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

        <div className="flex items-baseline gap-2.5">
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

      <div className="mt-5 h-64 w-full" aria-label={`Price history chart for ${title}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="molmitraIndigoFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.22} />
                <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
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
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t pt-4 text-xs sm:text-sm">
        <div>
          <dt className="text-[var(--muted-foreground)]">90-day low</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatINR(lowestPrice)}</dd>
        </div>
        <div>
          <dt className="text-[var(--muted-foreground)]">90-day average</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatINR(averagePrice)}</dd>
        </div>
        <div>
          <dt className="text-[var(--muted-foreground)]">90-day high</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatINR(highestPrice)}</dd>
        </div>
      </dl>
    </section>
  );
}
