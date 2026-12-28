"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Sparkles, TrendingDown, History } from "lucide-react";
import { fetchProducts, ProductSummary } from "@/lib/products-api";
import {
  loadRecentlyViewedIds,
  loadWatchlistIds,
  saveWatchlistIds,
} from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { PasteLinkBar } from "@/components/molmitra/paste-link-bar";
import { PriceCard } from "@/components/molmitra/price-card";
import {
  EmptyState,
  ErrorState,
  SkeletonCard,
} from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function DashboardPage() {
  const { toast } = useToast();
  const [catalog, setCatalog] = useState<ProductSummary[]>([]);
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProducts({});
      setCatalog(res.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load dashboard products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
    setRecentIds(loadRecentlyViewedIds());
    void loadDashboard();
  }, [loadDashboard]);

  const toggleWatchlist = (productId: string) => {
    const exists = watchlistIds.includes(productId);
    const next = exists
      ? watchlistIds.filter((id) => id !== productId)
      : [...watchlistIds, productId];
    setWatchlistIds(next);
    saveWatchlistIds(next);

    toast({
      title: exists ? "Removed from Watchlist" : "Added to Watchlist",
      tone: "info",
      action: {
        label: "Undo",
        onClick: () => {
          setWatchlistIds(watchlistIds);
          saveWatchlistIds(watchlistIds);
        },
      },
    });
  };

  // Tracked products with price drops shown first
  const trackedProducts = useMemo(() => {
    const list = catalog.filter((p) => watchlistIds.includes(p.id));
    return [...list].sort((a, b) => {
      const aDiff = a.lowest_price_inr - a.previous_price_inr;
      const bDiff = b.lowest_price_inr - b.previous_price_inr;
      return aDiff - bDiff;
    });
  }, [catalog, watchlistIds]);

  // Recent price drops across catalog
  const recentDrops = useMemo(() => {
    return catalog
      .filter((p) => p.lowest_price_inr < p.previous_price_inr)
      .sort(
        (a, b) =>
          (a.lowest_price_inr - a.previous_price_inr) / a.previous_price_inr -
          (b.lowest_price_inr - b.previous_price_inr) / b.previous_price_inr
      )
      .slice(0, 3);
  }, [catalog]);

  // Best deals relative to 90-day average
  const bestDeals = useMemo(() => {
    return [...catalog]
      .sort(
        (a, b) =>
          (a.lowest_price_inr - a.average_price_90d) / a.average_price_90d -
          (b.lowest_price_inr - b.average_price_90d) / b.average_price_90d
      )
      .slice(0, 3);
  }, [catalog]);

  // Recently viewed products
  const recentlyViewed = useMemo(() => {
    return recentIds
      .map((id) => catalog.find((p) => p.id === id))
      .filter((p): p is ProductSummary => Boolean(p))
      .slice(0, 3);
  }, [catalog, recentIds]);

  return (
    <AppShell
      title="Dashboard"
      description="Your tracked products, recent price drops, best deals, and recently viewed items (Demo data)."
    >
      <div className="space-y-8">
        <div className="rounded-2xl border bg-[var(--card)] p-5">
          <h2 className="mb-3 text-sm font-semibold">Check a product link</h2>
          <PasteLinkBar />
        </div>

        {error ? (
          <ErrorState
            title="Could not load dashboard"
            description={error}
            onRetry={() => void loadDashboard()}
          />
        ) : loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : (
          <>
            {/* 1. Tracked Products */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Bookmark className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  <span>Tracked products</span>
                </h2>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/watchlist">Manage watchlist</Link>
                </Button>
              </div>

              {trackedProducts.length === 0 ? (
                <EmptyState
                  icon={<Bookmark className="h-6 w-6" aria-hidden="true" />}
                  title="Track your first product"
                  description="Tap Watchlist on any product in Explore to monitor its price drops and set targets."
                  action={
                    <Button asChild>
                      <Link href="/explore">Explore 25 products</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {trackedProducts.slice(0, 3).map((product) => (
                    <PriceCard
                      key={product.id}
                      product={product}
                      inWatchlist
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* 2. Recent Price Drops */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <TrendingDown className="h-4 w-4 text-[var(--price-drop)]" aria-hidden="true" />
                  <span>Recent price drops</span>
                </h2>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/explore">See all</Link>
                </Button>
              </div>

              {recentDrops.length === 0 ? (
                <EmptyState
                  title="No recent price drops"
                  description="All tracked prices are steady right now."
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {recentDrops.map((product) => (
                    <PriceCard
                      key={product.id}
                      product={product}
                      inWatchlist={watchlistIds.includes(product.id)}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* 3. Best Deals vs 90d Average */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Sparkles className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  <span>Best deals (below 90-day average)</span>
                </h2>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {bestDeals.map((product) => (
                  <PriceCard
                    key={product.id}
                    product={product}
                    inWatchlist={watchlistIds.includes(product.id)}
                    onToggleWatchlist={toggleWatchlist}
                  />
                ))}
              </div>
            </section>

            {/* 4. Recently Viewed */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <History className="h-4 w-4 text-[var(--muted-foreground)]" aria-hidden="true" />
                  <span>Recently viewed</span>
                </h2>
              </div>

              {recentlyViewed.length === 0 ? (
                <EmptyState
                  title="Nothing viewed yet"
                  description="Open any product page from Explore to compare stores and inspect its 90-day chart."
                  action={
                    <Button asChild variant="outline">
                      <Link href="/explore">Browse Explore</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {recentlyViewed.map((product) => (
                    <PriceCard
                      key={product.id}
                      product={product}
                      inWatchlist={watchlistIds.includes(product.id)}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
