"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DEMO_PRODUCTS, DemoProduct } from "@/lib/demo-data";
import { loadWatchlistIds, saveWatchlistIds } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { PriceCard } from "@/components/molmitra/price-card";
import { EmptyState } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

const CATEGORIES: Array<"All" | DemoProduct["category"]> = [
  "All",
  "Laptops",
  "Smartphones",
  "Audio",
  "Displays",
  "Appliances",
];

export default function ExplorePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | DemoProduct["category"]>("All");
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEMO_PRODUCTS.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.storeName.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [query, category]);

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

  return (
    <AppShell
      title="Explore"
      description="Browse sample products across Indian stores (labeled Demo data)."
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, brands, or stores..."
              aria-label="Search demo products"
              className="h-10 w-full rounded-xl border bg-[var(--card)] pl-10 pr-4 text-sm placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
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

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching products"
            description="Try clearing your search or switching to another category."
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => (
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
    </AppShell>
  );
}
