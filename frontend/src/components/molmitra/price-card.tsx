"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck, Bell } from "lucide-react";
import { DemoProduct } from "@/lib/demo-data";
import { formatINR } from "@/lib/format";
import { DealBadge } from "./deal-badge";
import { Button } from "@/components/ui/button";

interface PriceCardProps {
  product: DemoProduct;
  inWatchlist?: boolean;
  onToggleWatchlist?: (productId: string) => void;
}

export function PriceCard({
  product,
  inWatchlist = false,
  onToggleWatchlist,
}: PriceCardProps) {
  return (
    <article className="flex flex-col justify-between rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] transition-colors duration-150 hover:border-[var(--input)]">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--muted-foreground)]">
            {product.storeName} · {product.category}
          </span>
          <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
            Demo data
          </span>
        </div>

        <h3 className="mt-2.5 line-clamp-2 text-base font-semibold leading-snug">
          {product.title}
        </h3>

        <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
          <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {formatINR(product.currentPrice)}
          </span>
          <DealBadge
            currentPrice={product.currentPrice}
            referencePrice={product.previousPrice}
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

      <div className="mt-4 flex items-center gap-2 pt-1">
        {onToggleWatchlist ? (
          <Button
            type="button"
            variant={inWatchlist ? "soft" : "outline"}
            size="sm"
            className="flex-1"
            onClick={() => onToggleWatchlist(product.id)}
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
                <span>Watchlist</span>
              </>
            )}
          </Button>
        ) : null}

        <Button asChild variant="ghost" size="sm">
          <Link href={`/alerts?product=${product.id}`}>
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span>Alert</span>
          </Link>
        </Button>
      </div>
    </article>
  );
}
