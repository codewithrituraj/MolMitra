"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { fetchProductById, ProductDetail } from "@/lib/products-api";
import { loadWatchlistIds, saveWatchlistIds } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { DealBadge } from "@/components/molmitra/deal-badge";
import { ChartCard } from "@/components/molmitra/chart-card";
import {
  ErrorState,
  Skeleton,
  SkeletonChart,
} from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id ?? "";
  const { toast } = useToast();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
  }, []);

  const loadDetail = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProductById(productId);
      setProduct(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load product details."
      );
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const inWatchlist = product ? watchlistIds.includes(product.id) : false;

  const toggleWatchlist = () => {
    if (!product) return;
    setWatchlistIds((prev) => {
      const exists = prev.includes(product.id);
      const next = exists
        ? prev.filter((id) => id !== product.id)
        : [...prev, product.id];
      saveWatchlistIds(next);
      toast({
        title: exists ? "Removed from Watchlist" : "Added to Watchlist",
        tone: "info",
      });
      return next;
    });
  };

  return (
    <AppShell
      title={product ? product.name : "Product Details"}
      description={
        product
          ? `${product.brand} · Model ${product.model_number} · ${product.variant}`
          : "Loading product details..."
      }
    >
      <div className="space-y-6">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>

        {error ? (
          <ErrorState
            title="Could not load product"
            description={error}
            onRetry={() => void loadDetail()}
          />
        ) : loading || !product ? (
          <div className="space-y-6">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <SkeletonChart />
          </div>
        ) : (
          <>
            {/* Above-the-fold Hero Summary: Price & Primary Actions visible without scrolling */}
            <section className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                  <span>{product.category}</span>
                  <span>·</span>
                  <span>Variant: {product.variant}</span>
                </div>
                {product.is_demo_data ? (
                  <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                    Demo data
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">
                    Lowest price at <strong>{product.lowest_store_name}</strong>
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                      {formatINR(product.lowest_price_inr)}
                    </span>
                    <DealBadge
                      currentPrice={product.lowest_price_inr}
                      referencePrice={product.previous_price_inr}
                      showAmount
                    />
                  </div>
                </div>

                {/* Main Actions */}
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    type="button"
                    size="lg"
                    variant={inWatchlist ? "soft" : "default"}
                    onClick={toggleWatchlist}
                    aria-pressed={inWatchlist}
                  >
                    {inWatchlist ? (
                      <>
                        <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                        <span>In Watchlist</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                        <span>Add to Watchlist</span>
                      </>
                    )}
                  </Button>

                  <Button asChild variant="outline" size="lg">
                    <Link href={`/alerts?product=${encodeURIComponent(product.id)}`}>
                      <Bell className="h-4 w-4" aria-hidden="true" />
                      <span>Set Price Alert</span>
                    </Link>
                  </Button>
                </div>
              </div>
            </section>

            {/* Store Listings Comparison */}
            <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Available Demo Stores</h2>
                {product.is_demo_data ? (
                  <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                    Demo data
                  </span>
                ) : null}
              </div>

              <div className="mt-4 divide-y">
                {product.listings.map((listing) => (
                  <div
                    key={listing.store_name}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold">{listing.store_name}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        MRP {formatINR(listing.mrp_inr)} ·{" "}
                        {listing.availability_status.replace("_", " ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold tabular-nums">
                        {formatINR(listing.effective_price_inr)}
                      </span>
                      <a
                        href={listing.product_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--muted)]"
                      >
                        <span>Visit</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 90-Day Price History Chart */}
            <ChartCard
              title="90-day price history"
              subtitle={`${product.name} · ${product.lowest_store_name}`}
              currentPrice={product.lowest_price_inr}
              previousPrice={product.previous_price_inr}
              lowestPrice={product.lowest_price_90d}
              averagePrice={product.average_price_90d}
              highestPrice={product.highest_price_90d}
              data={product.history}
              isDemoData={product.is_demo_data}
            />

            {/* Specifications */}
            {Object.keys(product.specifications).length > 0 ? (
              <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
                <h2 className="text-base font-semibold">Specifications</h2>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  {Object.entries(product.specifications).map(([key, value]) => (
                    <div
                      key={key}
                      className="rounded-xl bg-[var(--muted)] px-4 py-3 text-sm"
                    >
                      <dt className="text-xs text-[var(--muted-foreground)]">{key}</dt>
                      <dd className="mt-0.5 font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
