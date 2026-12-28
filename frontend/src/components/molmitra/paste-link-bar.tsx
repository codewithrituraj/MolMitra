"use client";

import React, { useState } from "react";
import { Link2, ArrowRight } from "lucide-react";
import { parseProductUrl, ParsedUrlResult } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface PasteLinkBarProps {
  onValidLink?: (result: ParsedUrlResult) => void;
  placeholder?: string;
  buttonLabel?: string;
}

export function PasteLinkBar({
  onValidLink,
  placeholder = "Paste an Amazon.in, Flipkart, or Croma product link...",
  buttonLabel = "Check price",
}: PasteLinkBarProps) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseProductUrl(url);
    if (!parsed.valid) {
      setError(parsed.reason ?? "Please enter a valid product link.");
      return;
    }

    setError(null);
    if (onValidLink) {
      onValidLink(parsed);
    } else {
      toast({
        title: parsed.supportedStore
          ? `Recognized ${parsed.storeName} link`
          : `Link validated (${parsed.storeName})`,
        description:
          "Phase 1 uses curated Demo data and does not scrape live store pages.",
        tone: "info",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Link2
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
          <input
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            placeholder={placeholder}
            aria-label="Product link"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "paste-link-error" : undefined}
            className="h-12 w-full rounded-xl border bg-[var(--card)] pl-10 pr-4 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          />
        </div>
        <Button type="submit" size="lg" className="h-12 shrink-0 px-6">
          <span>{buttonLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      {error ? (
        <p id="paste-link-error" className="mt-2 text-xs text-[var(--price-rise)]">
          {error}
        </p>
      ) : null}
    </form>
  );
}
