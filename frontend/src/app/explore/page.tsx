"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Search, SlidersHorizontal, X } from "lucide-react";
import { formatINR } from "@/lib/format";
import {
  buildSearchSuggestions,
  fetchProducts,
  ProductSortOption,
  ProductSummary,
} from "@/lib/products-api";
import { loadWatchlistIds, saveWatchlistIds } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { PriceCard } from "@/components/molmitra/price-card";
import {
  EmptyState,
  ErrorState,
  SkeletonCard,
} from "@/components/molmitra/states";
import { TrackProductModal } from "@/components/molmitra/track-product-modal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

const CATEGORIES = [
  "All",
  "Laptops",
  "Smartphones",
  "Audio",
  "Displays",
  "Tablets",
  "Wearables",
  "Accessories",
] as const;

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: "relevance", label: "Relevance" },
  { value: "price_asc", label: "Lowest price" },
  { value: "price_desc", label: "Highest price" },
  { value: "drop_desc", label: "Biggest drop" },
];

export default function ExplorePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [sort, setSort] = useState<ProductSortOption>("relevance");
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [allCatalog, setAllCatalog] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
  }, []);

  // Load full catalog once for instant as-you-type suggestions
  useEffect(() => {
    void fetchProducts({})
      .then((res) => setAllCatalog(res.items))
      .catch(() => {
        // Handled by main fetch below
      });
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProducts({ q: query, category, sort });
      setProducts(res.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load products from the backend."
      );
    } finally {
      setLoading(false);
    }
  }, [query, category, sort]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  const suggestions = useMemo(
    () => buildSearchSuggestions(allCatalog, query),
    [allCatalog, query]
  );

  const toggleWatchlist = (productId: string) => {
    setWatchlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      saveWatchlistIds(next);
      toast({
        title: exists ? "Removed from Watchlist" : "Added to Watchlist",
        tone: "info",
      });
      return next;
    });
  };

  const resetFilters = () => {
    setQuery("");
    setCategory("All");
    setSort("relevance");
  };

  return (
    <AppShell
      title="Explore"
      description="Browse 25 electronics products across 2 demo stores with 90-day price history (Demo data)."
    >
      <div className="space-y-5">
        {/* Search + Actions Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onFocus={() => setSuggestionsOpen(true)}
              onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 150)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSuggestionsOpen(false);
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setSuggestionsOpen(true);
              }}
              placeholder="Search laptops, phones, audio, or models..."
              aria-label="Search products"
              className="h-11 w-full rounded-xl border bg-[var(--card)] pl-10 pr-4 text-sm placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            />

            {/* As-you-type suggestions dropdown */}
            {suggestionsOpen && suggestions.length > 0 ? (
              <ul
                role="listbox"
                aria-label="Search suggestions"
                className="absolute left-0 right-0 top-12 z-30 overflow-hidden rounded-xl border bg-[var(--card)] shadow-lg"
              >
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        setSuggestionsOpen(false);
                        router.push(`/products/${encodeURIComponent(item.id)}`);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-[var(--muted)]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{item.name}</p>
                        <p className="truncate text-xs text-[var(--muted-foreground)]">
                          {item.lowest_store_name} · {item.variant}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {formatINR(item.lowest_price_inr)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile Filter Bottom Sheet Trigger */}
            <Button
              type="button"
              variant="outline"
              className="flex-1 md:hidden"
              onClick={() => setMobileFiltersOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filters &amp; Sort</span>
            </Button>

            {/* Desktop Sort */}
            <div className="hidden items-center gap-2 md:flex">
              <label
                htmlFor="desktop-sort"
                className="text-xs font-medium text-[var(--muted-foreground)]"
              >
                Sort:
              </label>
              <select
                id="desktop-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as ProductSortOption)}
                className="h-10 rounded-xl border bg-[var(--card)] px-3 text-sm"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <Button type="button" onClick={() => setTrackOpen(true)}>
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Submit link</span>
            </Button>
          </div>
        </div>

        {/* Desktop Category Filter Chips */}
        <div
          className="hidden flex-wrap gap-1.5 md:flex"
          role="group"
          aria-label="Filter by category"
        >
          {CATEGORIES.map((cat) => (
            <Button
              key={cat}
              type="button"
              size="sm"
              variant={category === cat ? "default" : "outline"}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>

        {/* Results */}
        {error ? (
          <ErrorState
            title="Could not load products"
            description={error}
            onRetry={() => void loadProducts()}
          />
        ) : loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title="No matching products found"
            description="Try a different keyword, reset your category filter, or submit a product link yourself."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" variant="outline" onClick={resetFilters}>
                  Reset filters
                </Button>
                <Button type="button" onClick={() => setTrackOpen(true)}>
                  Submit product link
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <PriceCard
                key={product.id}
                product={product}
                inWatchlist={watchlistIds.includes(product.id)}
                onToggleWatchlist={toggleWatchlist}
              />
            ))}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet for Filters & Sort */}
      {mobileFiltersOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filters and sort"
          className="fixed inset-0 z-50 flex items-end bg-black/50 md:hidden"
        >
          <div className="w-full rounded-t-2xl border-t bg-[var(--card)] p-5 text-[var(--card-foreground)] shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Filters &amp; Sort</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-[var(--muted-foreground)]">
                Category
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <Button
                    key={cat}
                    type="button"
                    size="sm"
                    variant={category === cat ? "default" : "outline"}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-[var(--muted-foreground)]">
                Sort by
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {SORT_OPTIONS.map((opt) => (
                  <Button
                    key={opt.value}
                    type="button"
                    size="sm"
                    variant={sort === opt.value ? "default" : "outline"}
                    onClick={() => setSort(opt.value)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  resetFilters();
                  setMobileFiltersOpen(false);
                }}
              >
                Reset
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Show results
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <TrackProductModal open={trackOpen} onClose={() => setTrackOpen(false)} />
    </AppShell>
  );
}
