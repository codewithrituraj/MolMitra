"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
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
import { formatINR } from "@/lib/format";
import {
  fetchProductById,
  fetchProducts,
  ProductDetail,
  ProductSummary,
} from "@/lib/products-api";
import { AppShell } from "@/components/layout/app-shell";
import { DealBadge } from "@/components/molmitra/deal-badge";
import { ErrorState, Skeleton } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";

const LINE_COLORS = ["var(--primary)", "var(--price-drop)", "#d97706"];

export default function ComparePage() {
  const [catalog, setCatalog] = useState<ProductSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([
    "macbook-air-m3-16-512",
    "asus-zenbook-14-oled",
  ]);
  const [details, setDetails] = useState<Record<string, ProductDetail>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProducts({});
      setCatalog(res.items);
      if (res.items.length >= 2) {
        setSelectedIds((prev) =>
          prev.every((id) => res.items.some((p) => p.id === id))
            ? prev
            : [res.items[0].id, res.items[1].id]
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load catalog.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    selectedIds.forEach((id) => {
      if (!details[id]) {
        void fetchProductById(id)
          .then((d) => setDetails((prev) => ({ ...prev, [id]: d })))
          .catch(() => {
            // Ignore individual load errors
          });
      }
    });
  }, [selectedIds, details]);

  const selectedProducts = useMemo(
    () =>
      selectedIds
        .map((id) => (details[id] as ProductSummary | undefined) ?? catalog.find((p) => p.id === id))
        .filter((p): p is ProductSummary => Boolean(p)),
    [selectedIds, details, catalog]
  );

  const chartData = useMemo(() => {
    const withHistory = selectedIds
      .map((id) => details[id])
      .filter((d): d is ProductDetail => Boolean(d && d.history.length > 0));
    if (withHistory.length === 0) return [];

    // Use last 30 points for clean comparison readability
    const base = withHistory[0].history.slice(-30);
    return base.map((pt, idx) => {
      const row: Record<string, string | number> = { date: pt.date };
      withHistory.forEach((prod, pIdx) => {
        const slice = prod.history.slice(-30);
        row[`p_${pIdx}`] = slice[idx]?.price ?? prod.lowest_price_inr;
      });
      return row;
    });
  }, [selectedIds, details]);

  const addThirdProduct = () => {
    if (selectedIds.length >= 3 || catalog.length === 0) return;
    const next = catalog.find((p) => !selectedIds.includes(p.id)) ?? catalog[0];
    setSelectedIds((prev) => [...prev, next.id]);
  };

  const removeSlot = (index: number) => {
    if (selectedIds.length <= 2) return;
    setSelectedIds((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <AppShell
      title="Compare Products"
      description="Compare up to 3 products side by side across stores and 90-day history (Demo data)."
    >
      <div className="space-y-6">
        {error ? (
          <ErrorState
            title="Could not load comparison"
            description={error}
            onRetry={() => void loadCatalog()}
          />
        ) : loading ? (
          <Skeleton className="h-72 w-full rounded-2xl" />
        ) : (
          <>
            {/* Product Selectors (up to 3) */}
            <div className="grid gap-4 md:grid-cols-3">
              {selectedIds.map((id, index) => (
                <div
                  key={index}
                  className="rounded-2xl border bg-[var(--card)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`compare-slot-${index}`}
                      className="text-xs font-medium text-[var(--muted-foreground)]"
                    >
                      Product {index + 1}
                    </label>
                    {selectedIds.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => removeSlot(index)}
                        aria-label={`Remove product ${index + 1}`}
                        className="rounded-md p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <select
                    id={`compare-slot-${index}`}
                    value={id}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedIds((prev) =>
                        prev.map((old, i) => (i === index ? val : old))
                      );
                    }}
                    className="mt-1.5 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
                  >
                    {catalog.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              {selectedIds.length < 3 ? (
                <button
                  type="button"
                  onClick={addThirdProduct}
                  className="flex min-h-[86px] items-center justify-center gap-2 rounded-2xl border border-dashed bg-[var(--card)] p-4 text-sm font-medium text-[var(--primary)] hover:bg-[var(--muted)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add 3rd product</span>
                </button>
              ) : null}
            </div>

            {/* Horizontally Scrollable Comparison Table (mobile-friendly with sticky first column) */}
            <section className="overflow-hidden rounded-2xl border bg-[var(--card)]">
              <div className="flex items-center justify-between border-b px-5 py-3.5">
                <h2 className="text-sm font-semibold">Side-by-side comparison</h2>
                <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                  Demo data
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-[var(--muted)]/50">
                      <th className="sticky left-0 z-10 w-36 bg-[var(--card)] px-4 py-3 text-xs font-semibold text-[var(--muted-foreground)]">
                        Metric
                      </th>
                      {selectedProducts.map((product) => (
                        <th key={product.id} className="min-w-[180px] px-4 py-3 font-semibold">
                          <Link
                            href={`/products/${encodeURIComponent(product.id)}`}
                            className="hover:text-[var(--primary)]"
                          >
                            {product.name}
                          </Link>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        Current lowest
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3 text-lg font-bold tabular-nums">
                          {formatINR(p.lowest_price_inr)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        Movement
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3">
                          <DealBadge
                            currentPrice={p.lowest_price_inr}
                            referencePrice={p.previous_price_inr}
                            showAmount
                          />
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        Lowest store
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3 text-xs">
                          {p.lowest_store_name}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        90-day low
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3 font-semibold text-[var(--price-drop)] tabular-nums">
                          {formatINR(p.lowest_price_90d)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        90-day average
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3 tabular-nums">
                          {formatINR(p.average_price_90d)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        90-day high
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3 tabular-nums">
                          {formatINR(p.highest_price_90d)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th className="sticky left-0 z-10 bg-[var(--card)] px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">
                        Variant
                      </th>
                      {selectedProducts.map((p) => (
                        <td key={p.id} className="px-4 py-3 text-xs text-[var(--muted-foreground)]">
                          {p.variant}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Overlaid 30-day Comparison Chart */}
            {chartData.length > 0 ? (
              <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">30-day price comparison</h2>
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
                      {selectedProducts.map((prod, idx) => (
                        <Line
                          key={prod.id}
                          type="monotone"
                          dataKey={`p_${idx}`}
                          name={prod.name}
                          stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                          strokeWidth={2.25}
                          dot={false}
                          isAnimationActive={!reducedMotion}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
