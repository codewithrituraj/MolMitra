"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Link2, X, Clock } from "lucide-react";
import { formatINR, parseProductUrl } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import {
  fetchMyPendingListings,
  PendingListing,
  submitTrackedProduct,
} from "@/lib/products-api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface TrackProductModalProps {
  open: boolean;
  onClose: () => void;
  initialUrl?: string;
}

const CATEGORIES = [
  "Laptops",
  "Smartphones",
  "Audio",
  "Displays",
  "Tablets",
  "Wearables",
  "Accessories",
  "Electronics",
];

export function TrackProductModal({
  open,
  onClose,
  initialUrl = "",
}: TrackProductModalProps) {
  const { toast } = useToast();
  const [url, setUrl] = useState(initialUrl);
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [variant, setVariant] = useState("");
  const [category, setCategory] = useState("Electronics");
  const [priceInput, setPriceInput] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingItems, setPendingItems] = useState<PendingListing[]>([]);

  useEffect(() => {
    if (initialUrl) setUrl(initialUrl);
  }, [initialUrl]);

  useEffect(() => {
    if (!open) return;
    const supabase = createClient();
    if (!supabase) return;
    void supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      try {
        const res = await fetchMyPendingListings(token);
        setPendingItems(res.items);
      } catch {
        // Ignore if backend is offline
      }
    });
  }, [open]);

  if (!open) return null;

  const parsed = url.trim() ? parseProductUrl(url) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const urlCheck = parseProductUrl(url);
    if (!urlCheck.valid) {
      setError(urlCheck.reason ?? "Please enter a valid product link.");
      return;
    }
    if (productName.trim().length < 2) {
      setError("Please enter the product name (at least 2 characters).");
      return;
    }

    const numericPrice = priceInput.trim() ? Number(priceInput) : undefined;
    if (numericPrice !== undefined && (!Number.isFinite(numericPrice) || numericPrice <= 0)) {
      setError("Price must be a positive number in ₹.");
      return;
    }

    const supabase = createClient();
    const sessionRes = supabase ? await supabase.auth.getSession() : null;
    const token = sessionRes?.data.session?.access_token;
    if (!token) {
      setError("Please log in to save a pending product submission.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitTrackedProduct(
        {
          url: url.trim(),
          product_name: productName.trim(),
          brand: brand.trim(),
          variant: variant.trim(),
          category,
          entered_price_inr: numericPrice,
          notes: notes.trim(),
        },
        token
      );
      setPendingItems((prev) => [created, ...prev]);
      setUrl("");
      setProductName("");
      setBrand("");
      setVariant("");
      setPriceInput("");
      setNotes("");
      toast({
        title: "Saved as pending listing",
        description: "Your submission stays private to your account until approved.",
        tone: "success",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your submission."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)] shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="track-modal-title" className="text-lg font-bold">
              Submit a product link
            </h2>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              We validate the URL without scraping the store. Your submission stays
              private as a pending listing until approved.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="track-url" className="block text-xs font-medium text-[var(--muted-foreground)]">
              Product URL *
            </label>
            <div className="relative mt-1">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]"
                aria-hidden="true"
              />
              <input
                id="track-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.amazon.in/dp/..."
                className="h-10 w-full rounded-xl border bg-[var(--background)] pl-9 pr-3 text-sm"
              />
            </div>
            {parsed?.valid ? (
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                Store detected: <strong>{parsed.storeName}</strong>
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="track-name" className="block text-xs font-medium text-[var(--muted-foreground)]">
              Product name *
            </label>
            <input
              id="track-name"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Sony WH-1000XM5 Wireless Headphones"
              className="mt-1 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="track-brand" className="block text-xs font-medium text-[var(--muted-foreground)]">
                Brand
              </label>
              <input
                id="track-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Sony"
                className="mt-1 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="track-variant" className="block text-xs font-medium text-[var(--muted-foreground)]">
                Variant (kept separate)
              </label>
              <input
                id="track-variant"
                type="text"
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
                placeholder="e.g. 256GB / Black"
                className="mt-1 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="track-category" className="block text-xs font-medium text-[var(--muted-foreground)]">
                Category
              </label>
              <select
                id="track-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="track-price" className="block text-xs font-medium text-[var(--muted-foreground)]">
                Current price you saw (₹)
              </label>
              <input
                id="track-price"
                type="number"
                min={1}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="e.g. 24990"
                className="mt-1 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--price-rise-border)] bg-[var(--price-rise-bg)] p-3 text-xs text-[var(--price-rise)]"
            >
              {error}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save pending listing</span>
              )}
            </Button>
          </div>
        </form>

        {pendingItems.length > 0 ? (
          <div className="mt-6 border-t pt-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Your private pending submissions ({pendingItems.length})</span>
            </h3>
            <ul className="mt-2.5 space-y-2">
              {pendingItems.slice(0, 4).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--muted)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.product_name}</p>
                    <p className="truncate text-[var(--muted-foreground)]">
                      {item.store_name}
                      {item.variant ? ` · ${item.variant}` : ""}
                      {item.entered_price_inr
                        ? ` · ${formatINR(item.entered_price_inr)}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border bg-[var(--card)] px-2 py-0.5 text-[11px] font-medium">
                    Pending
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
