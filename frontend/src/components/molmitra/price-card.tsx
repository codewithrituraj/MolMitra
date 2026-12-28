"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck, Bell, ArrowUpRight } from "lucide-react";
import { DemoProduct } from "@/lib/demo-data";
import { ProductSummary } from "@/lib/products-api";
import { formatINR } from "@/lib/format";
import { DealBadge } from "./deal-badge";
import { Button } from "@/components/ui/button";

type CardProduct = DemoProduct | ProductSummary;

function isApiProduct(p: CardProduct): p is ProductSummary {
  return "lowest_price_inr" in p;
}

interface PriceCardProps {
  product: CardProduct;
  inWatchlist?: boolean;
  onToggleWatchlist?: (productId: string) => void;
}

export function PriceCard({
  product,
  inWatchlist = false,
  onToggleWatchlist,
}: PriceCardProps) {
  const title = isApiProduct(product) ? product.name : product.title;
  const storeName = isApiProduct(product)
    ? product.lowest_store_name
    : product.storeName;
  const currentPrice = isApiProduct(product)
    ? product.lowest_price_inr
    : product.currentPrice;
  const previousPrice = isApiProduct(product)
    ? product.previous_price_inr
    : product.previousPrice;
  const low90 = isApiProduct(product)
    ? product.lowest_price_90d
    : product.lowestPrice90d;
  const avg90 = isApiProduct(product)
    ? product.average_price_90d
    : product.averagePrice90d;
  const high90 = isApiProduct(product)
    ? product.highest_price_90d
    : product.highestPrice90d;
  const variant = isApiProduct(product) ? product.variant : undefined;
  const isDemo = isApiProduct(product) ? product.is_demo_data : product.isDemoData;

  return (
    <article className="flex flex-col justify-between rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] transition-colors duration-150 hover:border-[var(--input)]">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-[var(--muted-foreground)]">
            {storeName} · {product.category}
          </span>
          {isDemo ? (
            <span className="shrink-0 rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
              Demo data
            </span>
          ) : null}
        </div>

        <Link
          href={`/products/${encodeURIComponent(product.id)}`}
          className="group mt-2.5 block focus-visible:outline-none"
        >
          <h3 className="line-clamp-2 text-base font-semibold leading-snug group-hover:text-[var(--primary)]">
            {title}
          </h3>
        </Link>

        {variant ? (
          <p className="mt-1 truncate text-xs text-[var(--muted-foreground)]">
            {variant}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
          <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {formatINR(currentPrice)}
          </span>
          <DealBadge currentPrice={currentPrice} referencePrice={previousPrice} />
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[var(--muted)] p-3 text-xs">
          <div>
            <dt className="text-[var(--muted-foreground)]">90d Low</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatINR(low90)}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted-foreground)]">90d Avg</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatINR(avg90)}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted-foreground)]">90d High</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{formatINR(high90)}</dd>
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
          <Link href={`/alerts?product=${encodeURIComponent(product.id)}`}>
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span>Alert</span>
          </Link>
        </Button>

        <Button asChild variant="ghost" size="icon" aria-label={`View details for ${title}`}>
          <Link href={`/products/${encodeURIComponent(product.id)}`}>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  );
}
