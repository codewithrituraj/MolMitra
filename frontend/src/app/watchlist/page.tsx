"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2, ArrowUpRight } from "lucide-react";
import { formatINR } from "@/lib/format";
import { fetchProducts, ProductSummary } from "@/lib/products-api";
import { createClient } from "@/lib/supabase/client";
import { loadWatchlistIds, saveWatchlistIds } from "@/lib/storage";
import {
  addWatchlistApi,
  computeTargetPriceFromPercent,
  fetchWatchlist,
  removeWatchlistApi,
  sortDropsFirst,
  updateWatchlistTargetApi,
  WatchlistItem,
} from "@/lib/watchlist-api";
import { AppShell } from "@/components/layout/app-shell";
import { DealBadge } from "@/components/molmitra/deal-badge";
import { TargetPriceEditor } from "@/components/molmitra/target-price-editor";
import {
  EmptyState,
  ErrorState,
  SkeletonCard,
} from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function WatchlistPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [draftTargets, setDraftTargets] = useState<Record<string, number>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      const token = session?.access_token ?? null;
      setAccessToken(token);

      const localIds = loadWatchlistIds();

      if (token) {
        let res = await fetchWatchlist(token);
        // Sync any locally-added IDs from Explore/Product Details on first load
        if (res.items.length === 0 && localIds.length > 0) {
          for (const pid of localIds) {
            try {
              await addWatchlistApi(token, pid);
            } catch {
              // Ignore unknown demo IDs
            }
          }
          res = await fetchWatchlist(token);
        }
        setItems(sortDropsFirst(res.items));
      } else {
        const catalog = await fetchProducts({});
        const mapped: WatchlistItem[] = catalog.items
          .filter((p: ProductSummary) => localIds.includes(p.id))
          .map((p: ProductSummary) => {
            const diff = Math.round(p.lowest_price_inr - p.previous_price_inr);
            const pct =
              p.previous_price_inr > 0
                ? Number(((diff / p.previous_price_inr) * 100).toFixed(1))
                : 0;
            return {
              id: `local-${p.id}`,
              user_id: "local",
              product_id: p.id,
              product_name: p.name,
              brand: p.brand,
              variant: p.variant,
              category: p.category,
              store_name: p.lowest_store_name,
              current_price_inr: p.lowest_price_inr,
              previous_price_inr: p.previous_price_inr,
              target_price_inr: computeTargetPriceFromPercent(p.lowest_price_inr, 5),
              change_amount: diff,
              change_percent: pct,
              direction: diff < 0 ? "drop" : diff > 0 ? "rise" : "stable",
              lowest_price_90d: p.lowest_price_90d,
              highest_price_90d: p.highest_price_90d,
              average_price_90d: p.average_price_90d,
              is_demo_data: p.is_demo_data,
              created_at: "",
            };
          });
        setItems(sortDropsFirst(mapped));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load watchlist.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sortedItems = useMemo(() => sortDropsFirst(items), [items]);

  const handleRemove = async (item: WatchlistItem) => {
    const prevItems = items;
    setItems((curr) => curr.filter((x) => x.product_id !== item.product_id));
    saveWatchlistIds(loadWatchlistIds().filter((id) => id !== item.product_id));

    if (accessToken) {
      try {
        await removeWatchlistApi(accessToken, item.product_id);
      } catch {
        // Restore on failure
        setItems(prevItems);
        toast({ title: "Could not remove item", tone: "error" });
        return;
      }
    }

    toast({
      title: `Removed ${item.product_name}`,
      tone: "info",
      action: {
        label: "Undo",
        onClick: () => {
          void (async () => {
            saveWatchlistIds([...loadWatchlistIds(), item.product_id]);
            if (accessToken) {
              const restored = await addWatchlistApi(
                accessToken,
                item.product_id,
                item.target_price_inr
              );
              setItems((curr) => sortDropsFirst([restored, ...curr]));
            } else {
              setItems((curr) => sortDropsFirst([item, ...curr]));
            }
          })();
        },
      },
    });
  };

  const handleSaveTarget = async (item: WatchlistItem) => {
    const nextTarget =
      draftTargets[item.product_id] ??
      item.target_price_inr ??
      computeTargetPriceFromPercent(item.current_price_inr, 5);

    if (!Number.isFinite(nextTarget) || nextTarget <= 0) {
      toast({ title: "Enter a valid ₹ target price", tone: "error" });
      return;
    }

    if (accessToken) {
      try {
        const updated = await updateWatchlistTargetApi(
          accessToken,
          item.product_id,
          nextTarget
        );
        setItems((curr) =>
          curr.map((x) => (x.product_id === item.product_id ? updated : x))
        );
      } catch {
        toast({ title: "Could not update target price", tone: "error" });
        return;
      }
    } else {
      setItems((curr) =>
        curr.map((x) =>
          x.product_id === item.product_id ? { ...x, target_price_inr: nextTarget } : x
        )
      );
    }

    toast({
      title: "Target price updated",
      description: `Alert target set to ${formatINR(nextTarget)}.`,
      tone: "success",
    });
  };

  return (
    <AppShell
      title="My Watchlist"
      description="Price drops are shown first. Set a target price using the slider or quick 5% / 10% options (Demo data)."
    >
      {error ? (
        <ErrorState
          title="Could not load watchlist"
          description={error}
          onRetry={() => void loadData()}
        />
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : sortedItems.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-6 w-6" aria-hidden="true" />}
          title="Start by tracking your first product"
          description="Browse 25 electronics products in Explore, tap Watchlist on anything you're considering, and Molmitra will highlight price drops here first."
          action={
            <Button asChild size="lg">
              <Link href="/explore">Explore products</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {sortedItems.map((item) => {
            const draft =
              draftTargets[item.product_id] ??
              item.target_price_inr ??
              computeTargetPriceFromPercent(item.current_price_inr, 5);

            return (
              <article
                key={item.product_id}
                className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)]"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                      <span>{item.store_name}</span>
                      <span>·</span>
                      <span>{item.variant}</span>
                      {item.is_demo_data ? (
                        <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px]">
                          Demo data
                        </span>
                      ) : null}
                    </div>
                    <Link
                      href={`/products/${encodeURIComponent(item.product_id)}`}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-base font-semibold hover:text-[var(--primary)] sm:text-lg"
                    >
                      <span>{item.product_name}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left sm:text-right">
                      <span className="text-2xl font-bold tabular-nums">
                        {formatINR(item.current_price_inr)}
                      </span>
                      <div className="mt-1">
                        <DealBadge
                          currentPrice={item.current_price_inr}
                          referencePrice={item.previous_price_inr}
                          showAmount
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove ${item.product_name} from watchlist`}
                      onClick={() => void handleRemove(item)}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--muted-foreground)]" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-[var(--muted)] p-4">
                  <TargetPriceEditor
                    idPrefix={`wl-${item.product_id}`}
                    currentPrice={item.current_price_inr}
                    value={draft}
                    onChange={(nextVal) =>
                      setDraftTargets((prev) => ({
                        ...prev,
                        [item.product_id]: nextVal,
                      }))
                    }
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[var(--muted-foreground)] tabular-nums">
                      Saved target:{" "}
                      <strong className="text-[var(--foreground)]">
                        {item.target_price_inr ? formatINR(item.target_price_inr) : "Not set"}
                      </strong>
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSaveTarget(item)}
                    >
                      Save target
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
