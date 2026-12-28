"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEMO_PRODUCTS } from "@/lib/demo-data";
import { formatINR } from "@/lib/format";
import { AppShell } from "@/components/layout/app-shell";
import { DealBadge } from "@/components/molmitra/deal-badge";

export default function ComparePage() {
  const [leftId, setLeftId] = useState(DEMO_PRODUCTS[0].id);
  const [rightId, setRightId] = useState(DEMO_PRODUCTS[2].id);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
  }, []);

  const leftProduct = useMemo(
    () => DEMO_PRODUCTS.find((p) => p.id === leftId) ?? DEMO_PRODUCTS[0],
    [leftId]
  );
  const rightProduct = useMemo(
    () => DEMO_PRODUCTS.find((p) => p.id === rightId) ?? DEMO_PRODUCTS[1],
    [rightId]
  );

  const chartData = useMemo(() => {
    return leftProduct.history.map((point, index) => ({
      date: point.date,
      [leftProduct.brand]: point.price,
      [rightProduct.brand]: rightProduct.history[index]?.price ?? rightProduct.currentPrice,
    }));
  }, [leftProduct, rightProduct]);

  return (
    <AppShell
      title="Compare Products"
      description="Compare two products side by side using 90-day price history (Demo data)."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border bg-[var(--card)] p-4">
            <label htmlFor="compare-left" className="block text-xs font-medium text-[var(--muted-foreground)]">
              Product A
            </label>
            <select
              id="compare-left"
              value={leftId}
              onChange={(e) => setLeftId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
            >
              {DEMO_PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border bg-[var(--card)] p-4">
            <label htmlFor="compare-right" className="block text-xs font-medium text-[var(--muted-foreground)]">
              Product B
            </label>
            <select
              id="compare-right"
              value={rightId}
              onChange={(e) => setRightId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
            >
              {DEMO_PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Side-by-side summary cards */}
        <div className="grid gap-4 md:grid-cols-2">
          {[leftProduct, rightProduct].map((product, idx) => (
            <div key={`${product.id}-${idx}`} className="rounded-2xl border bg-[var(--card)] p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--muted-foreground)]">
                  {product.storeName} · {product.category}
                </span>
                <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                  Demo data
                </span>
              </div>
              <h2 className="mt-2 text-base font-semibold">{product.title}</h2>
              <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl font-bold tabular-nums">
                  {formatINR(product.currentPrice)}
                </span>
                <DealBadge
                  currentPrice={product.currentPrice}
                  referencePrice={product.previousPrice}
                  showAmount
                />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[var(--muted)] p-3 text-xs">
                <div>
                  <dt className="text-[var(--muted-foreground)]">90d Low</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">
                    {formatINR(product.lowestPrice90d)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">90d Avg</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">
                    {formatINR(product.averagePrice90d)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--muted-foreground)]">90d High</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">
                    {formatINR(product.highestPrice90d)}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        {/* Comparison Chart */}
        <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">90-day price comparison</h2>
            <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
              Demo data
            </span>
          </div>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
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
                />
                <Tooltip
                  formatter={(value: number) => formatINR(value)}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "0.75rem",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey={leftProduct.brand}
                  name={`A: ${leftProduct.brand}`}
                  stroke="var(--primary)"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={!reducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey={rightProduct.brand}
                  name={`B: ${rightProduct.brand}`}
                  stroke="var(--muted-foreground)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={!reducedMotion}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
