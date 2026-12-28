"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IndianRupee,
  Link2,
  LineChart,
  Bell,
  Sun,
  Moon,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { DEMO_PRODUCTS } from "@/lib/demo-data";
import { ParsedUrlResult } from "@/lib/format";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { PasteLinkBar } from "@/components/molmitra/paste-link-bar";
import { ChartCard } from "@/components/molmitra/chart-card";

const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Paste a product link",
    description:
      "Drop a link from Amazon.in, Flipkart, Croma, Reliance Digital, or Tata CLiQ.",
    icon: Link2,
  },
  {
    step: "2",
    title: "See the real price history",
    description:
      "Compare today's price against the 90-day low, average, and high in clean ₹ format.",
    icon: LineChart,
  },
  {
    step: "3",
    title: "Set a calm price alert",
    description:
      "Pick your target price and wait for a quiet notification when it actually drops.",
    icon: Bell,
  },
] as const;

export default function LandingPage() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { toast } = useToast();
  const sampleProduct = DEMO_PRODUCTS[0];

  const handleLinkSubmit = (parsed: ParsedUrlResult) => {
    toast({
      title: `Link recognized (${parsed.storeName})`,
      description:
        "Opening Dashboard with curated Demo data. Live store scraping is disabled in Phase 1.",
      tone: "success",
    });
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Top Header */}
      <header className="border-b bg-[var(--card)]/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-lg">Molmitra</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle colour theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/explore">Explore</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/dashboard">Dashboard</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-4xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-[var(--primary-soft)] px-3 py-1 text-xs font-medium text-[var(--primary-soft-foreground)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Calm price tracking for India
          </span>

          <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
            Know the real price before you buy.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[var(--muted-foreground)] sm:text-lg">
            Molmitra (<em>mol</em> = price, <em>mitra</em> = friend) helps you check
            historical prices across Indian stores without fake countdowns, noisy
            banners, or urgency tricks.
          </p>

          <div className="mx-auto mt-8 max-w-2xl text-left">
            <PasteLinkBar onValidLink={handleLinkSubmit} />
            <p className="mt-2.5 text-center text-xs text-[var(--muted-foreground)]">
              Phase 1 preview: link validation is live; product charts below use labeled Demo data.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section className="border-y bg-[var(--card)] py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                How Molmitra works
              </h2>
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                Three quiet steps to buy with confidence.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border bg-[var(--background)] p-6"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold">
                      {item.step}. {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Sample Price Chart */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                See the full picture, not just today&apos;s sticker
              </h2>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Clear Indian rupee formatting and honest 90-day context.
              </p>
            </div>
          </div>

          <ChartCard
            title={sampleProduct.title}
            subtitle={`${sampleProduct.storeName} · ${sampleProduct.category}`}
            currentPrice={sampleProduct.currentPrice}
            previousPrice={sampleProduct.previousPrice}
            lowestPrice={sampleProduct.lowestPrice90d}
            averagePrice={sampleProduct.averagePrice90d}
            highestPrice={sampleProduct.highestPrice90d}
            data={sampleProduct.history}
            isDemoData
          />
        </section>

        {/* Call to Action */}
        <section className="border-t bg-[var(--card)] py-14">
          <div className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready for calmer shopping?
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[var(--muted-foreground)]">
              Explore sample products, compare prices side by side, and try setting a
              target price alert.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/dashboard">
                  <span>Open Dashboard</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/compare">Compare Products</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-6 text-center text-xs text-[var(--muted-foreground)]">
        Molmitra · Phase 1 · Sample prices shown are labeled Demo data.
      </footer>
    </div>
  );
}
