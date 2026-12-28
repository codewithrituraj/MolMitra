"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { DEMO_PRODUCTS } from "@/lib/demo-data";
import { loadWatchlistIds, saveWatchlistIds } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { PriceCard } from "@/components/molmitra/price-card";
import { EmptyState, SkeletonCard } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function WatchlistPage() {
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setWatchlistIds(loadWatchlistIds());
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

  const items = DEMO_PRODUCTS.filter((p) => watchlistIds.includes(p.id));

  return (
    <AppShell
      title="My Watchlist"
      description="Products you are quietly keeping an eye on (saved locally with Demo data)."
    >
      {!ready ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-6 w-6" aria-hidden="true" />}
          title="Your watchlist is empty"
          description="Add products from Explore to track their price history in one calm place."
          action={
            <Button asChild>
              <Link href="/explore">Browse Explore</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => (
            <PriceCard
              key={product.id}
              product={product}
              inWatchlist
              onToggleWatchlist={toggleWatchlist}
            />
          ))}
        </div>
      )}
    </AppShell>
  );
}
