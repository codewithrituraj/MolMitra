"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DEMO_PRODUCTS } from "@/lib/demo-data";
import { formatINR } from "@/lib/format";
import { loadAlerts, loadWatchlistIds, saveWatchlistIds } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { PasteLinkBar } from "@/components/molmitra/paste-link-bar";
import { ChartCard } from "@/components/molmitra/chart-card";
import { PriceCard } from "@/components/molmitra/price-card";
import { SkeletonCard, SkeletonChart } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function DashboardPage() {
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);
  const [alertCount, setAlertCount] = useState<number>(0);
  const [ready, setReady] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
    setAlertCount(loadAlerts().filter((a) => a.active).length);
    setReady(true);
  }, []);

  const toggleWatchlist = (productId: string) => {
    setWatchlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      saveWatchlistIds(next);
      toast({
        title: exists ? "Removed from Watchlist" : "Added to Watchlist",
        tone: "info",
      });
      return next;
    });
  };

  const featured = DEMO_PRODUCTS[0];
  const watchedProducts = DEMO_PRODUCTS.filter((p) => watchlistIds.includes(p.id));
  const dropCount = DEMO_PRODUCTS.filter((p) => p.currentPrice < p.previousPrice).length;

  return (
    <AppShell
      title="Dashboard"
      description="Your calm overview of tracked products and recent price movements (Demo data)."
    >
      <div className="space-y-6">
        <div className="rounded-2xl border bg-[var(--card)] p-5">
          <h2 className="mb-3 text-sm font-semibold">Check a product link</h2>
          <PasteLinkBar />
        </div>

        {/* Summary Metrics */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border bg-[var(--card)] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                Watchlist items
              </span>
              <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                Demo data
              </span>
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {ready ? watchlistIds.length : "—"}
            </p>
          </div>

          <div className="rounded-2xl border bg-[var(--card)] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                Active price alerts
              </span>
              <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                Demo data
              </span>
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {ready ? alertCount : "—"}
            </p>
          </div>

          <div className="rounded-2xl border bg-[var(--card)] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                Catalog price drops
              </span>
              <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                Demo data
              </span>
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {dropCount} <span className="text-sm font-normal text-[var(--muted-foreground)]">of {DEMO_PRODUCTS.length}</span>
            </p>
          </div>
        </div>

        {/* Featured Price History Chart */}
        {ready ? (
          <ChartCard
            title={featured.title}
            subtitle={`${featured.storeName} · Lowest 90d: ${formatINR(featured.lowestPrice90d)}`}
            currentPrice={featured.currentPrice}
            previousPrice={featured.previousPrice}
            lowestPrice={featured.lowestPrice90d}
            averagePrice={featured.averagePrice90d}
            highestPrice={featured.highestPrice90d}
            data={featured.history}
            isDemoData
          />
        ) : (
          <SkeletonChart />
        )}

        {/* Watchlist Preview */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">From your Watchlist</h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/watchlist">View all</Link>
            </Button>
          </div>

          {!ready ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(watchedProducts.length > 0 ? watchedProducts : DEMO_PRODUCTS.slice(0, 3)).map(
                (product) => (
                  <PriceCard
                    key={product.id}
                    product={product}
                    inWatchlist={watchlistIds.includes(product.id)}
                    onToggleWatchlist={toggleWatchlist}
                  />
                )
              )}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
