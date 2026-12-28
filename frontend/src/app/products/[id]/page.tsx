"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Bookmark,
  BookmarkCheck,
  Clock,
  ExternalLink,
  MessageSquare,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import {
  fetchProductIntelligence,
  ProductIntelligenceResponse,
} from "@/lib/intelligence-api";
import {
  fetchProductById,
  fetchProductHistory,
  fetchProductPrices,
  formatLastChecked,
  HistoryPeriod,
  ProductDetail,
  ProductHistoryResponse,
  ProductPricesResponse,
} from "@/lib/products-api";
import {
  loadWatchlistIds,
  recordRecentlyViewed,
  saveWatchlistIds,
} from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { AskMolmitraDrawer } from "@/components/molmitra/ask-molmitra-drawer";
import { DealBadge } from "@/components/molmitra/deal-badge";
import { ChartCard } from "@/components/molmitra/chart-card";
import { VerdictCard } from "@/components/molmitra/verdict-card";
import {
  EmptyState,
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
  const [prices, setPrices] = useState<ProductPricesResponse | null>(null);
  const [historyData, setHistoryData] = useState<ProductHistoryResponse | null>(null);
  const [intelligence, setIntelligence] = useState<ProductIntelligenceResponse | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [period, setPeriod] = useState<HistoryPeriod>("30d");
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
    if (productId) {
      recordRecentlyViewed(productId);
    }
  }, [productId]);

  const loadInitial = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const [detailRes, pricesRes, histRes, intelRes] = await Promise.all([
        fetchProductById(productId),
        fetchProductPrices(productId),
        fetchProductHistory(productId, "30d"),
        fetchProductIntelligence(productId),
      ]);
      setProduct(detailRes);
      setPrices(pricesRes);
      setHistoryData(histRes);
      setIntelligence(intelRes);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load product details."
      );
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handlePeriodChange = async (nextPeriod: HistoryPeriod) => {
    setPeriod(nextPeriod);
    if (!productId) return;
    setHistoryLoading(true);
    try {
      const histRes = await fetchProductHistory(productId, nextPeriod);
      setHistoryData(histRes);
    } catch {
      toast({
        title: "Could not switch period",
        description: "Please try again.",
        tone: "error",
      });
    } finally {
      setHistoryLoading(false);
    }
  };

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

  const lastCheckedText = formatLastChecked(
    prices?.last_checked_at ?? historyData?.last_checked_at
  );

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
            onRetry={() => void loadInitial()}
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
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lastCheckedText}</span>
                  </span>
                  {product.is_demo_data ? (
                    <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                      Demo data
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  {prices && !prices.available ? (
                    <p className="text-sm font-semibold text-[var(--price-rise)]">
                      Currently unavailable across tracked stores
                    </p>
                  ) : (
                    <>
                      <p className="text-xs font-medium text-[var(--muted-foreground)]">
                        Lowest price at{" "}
                        <strong>
                          {prices?.lowest_store_name ?? product.lowest_store_name}
                        </strong>
                      </p>
                      <div className="mt-1 flex flex-wrap items-baseline gap-3">
                        <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                          {formatINR(
                            prices?.lowest_price_inr ?? product.lowest_price_inr
                          )}
                        </span>
                        <DealBadge
                          currentPrice={
                            prices?.lowest_price_inr ?? product.lowest_price_inr
                          }
                          referencePrice={product.previous_price_inr}
                          showAmount
                        />
                      </div>
                    </>
                  )}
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

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setAskOpen(true)}
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    <span>Ask Molmitra</span>
                  </Button>
                </div>
              </div>
            </section>

            {/* Phase 7 Deal Verdict Card (Label, 1 reason, evidence on tap) */}
            {intelligence ? (
              <VerdictCard
                verdict={intelligence.verdict}
                discountCheck={intelligence.discount_check}
                isDemoData={intelligence.is_demo_data}
              />
            ) : null}

            {/* Store Listings Comparison */}
            <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Store Price Comparison</h2>
                {product.is_demo_data ? (
                  <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                    Demo data
                  </span>
                ) : null}
              </div>

              {(prices?.listings ?? product.listings).length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No store listings available"
                    description="Store pricing for this variant will appear once checked."
                  />
                </div>
              ) : (
                <div className="mt-4 divide-y">
                  {(prices?.listings ?? product.listings).map((listing, index) => (
                    <div
                      key={listing.store_name}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">{listing.store_name}</p>
                          {index === 0 ? (
                            <span className="rounded-full bg-[var(--price-drop-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--price-drop)]">
                              Lowest
                            </span>
                          ) : null}
                        </div>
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
              )}
            </section>

            {/* 7d / 30d / 90d Price History Chart */}
            <ChartCard
              title="Price history"
              subtitle={`${product.name} · ${
                prices?.lowest_store_name ?? product.lowest_store_name
              }`}
              summaryText={historyData?.stats.summary}
              lastCheckedLabel={lastCheckedText}
              currentPrice={
                historyData?.stats.current_price ?? product.lowest_price_inr
              }
              previousPrice={product.previous_price_inr}
              lowestPrice={
                historyData?.stats.lowest_price ?? product.lowest_price_90d
              }
              lowestDate={historyData?.stats.lowest_date ?? undefined}
              averagePrice={
                historyData?.stats.average_price ?? product.average_price_90d
              }
              highestPrice={
                historyData?.stats.highest_price ?? product.highest_price_90d
              }
              data={historyData?.points ?? product.history}
              isDemoData={product.is_demo_data}
              activePeriod={period}
              onPeriodChange={handlePeriodChange}
              loading={historyLoading}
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

            {/* Cheaper Alternatives with Similar Specs */}
            {intelligence && intelligence.alternatives.length > 0 ? (
              <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">
                    Cheaper alternatives with similar specs
                  </h2>
                  <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                    Demo data
                  </span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {intelligence.alternatives.map((alt) => (
                    <Link
                      key={alt.id}
                      href={`/products/${encodeURIComponent(alt.id)}`}
                      className="flex flex-col justify-between rounded-xl border bg-[var(--background)] p-4 transition-colors hover:border-[var(--primary)]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold leading-snug">
                            {alt.name}
                          </h3>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                          {alt.lowest_store_name} · {alt.variant}
                        </p>
                        {alt.shared_specs.length > 0 ? (
                          <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                            {alt.shared_specs.join(" · ")}
                          </p>
                        ) : null}
                      </div>
                      <div className="mt-3 flex items-baseline justify-between gap-2 border-t pt-2.5">
                        <span className="text-base font-bold tabular-nums">
                          {formatINR(alt.lowest_price_inr)}
                        </span>
                        <span className="text-xs font-medium text-[var(--price-drop)] tabular-nums">
                          Save {formatINR(alt.savings_inr)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>

      {product ? (
        <AskMolmitraDrawer
          open={askOpen}
          onClose={() => setAskOpen(false)}
          productId={product.id}
          productName={product.name}
          currentPrice={prices?.lowest_price_inr ?? product.lowest_price_inr}
          storeName={prices?.lowest_store_name ?? product.lowest_store_name}
        />
      ) : null}
    </AppShell>
  );
}
