/**
 * Pure formatting and URL parsing utilities for Molmitra.
 */

export const SUPPORTED_STORES: Record<string, string> = {
  "amazon.in": "Amazon India",
  "www.amazon.in": "Amazon India",
  "flipkart.com": "Flipkart",
  "www.flipkart.com": "Flipkart",
  "croma.com": "Croma",
  "www.croma.com": "Croma",
  "reliancedigital.in": "Reliance Digital",
  "www.reliancedigital.in": "Reliance Digital",
  "tatacliq.com": "Tata CLiQ",
  "www.tatacliq.com": "Tata CLiQ",
  "myntra.com": "Myntra",
  "www.myntra.com": "Myntra",
};

export interface ParsedUrlResult {
  valid: boolean;
  normalizedUrl: string;
  hostname: string;
  storeName: string;
  supportedStore: boolean;
  reason?: string;
}

export type PriceDirection = "drop" | "rise" | "stable";

export interface PriceDelta {
  amount: number;
  percent: number;
  direction: PriceDirection;
}

/**
 * Format a number in Indian numbering format, e.g. 124999 -> "₹1,24,999".
 */
export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "₹0";
  }
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));

  return rounded < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}

/**
 * Compute price delta and direction between current and reference price.
 */
export function calculatePriceDelta(current: number, reference: number): PriceDelta {
  const diff = Math.round(current - reference);
  const percent = reference > 0 ? Number(((diff / reference) * 100).toFixed(1)) : 0;

  let direction: PriceDirection = "stable";
  if (diff < 0) direction = "drop";
  else if (diff > 0) direction = "rise";

  return {
    amount: diff,
    percent,
    direction,
  };
}

/**
 * Validate and classify a pasted product URL without any network fetching or scraping.
 */
export function parseProductUrl(rawUrl: string): ParsedUrlResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: "",
      hostname: "",
      storeName: "Unknown",
      supportedStore: false,
      reason: "Please paste a product link.",
    };
  }

  const candidate = trimmed.includes("://") ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        normalizedUrl: "",
        hostname: "",
        storeName: "Unknown",
        supportedStore: false,
        reason: "Enter a valid http or https product link.",
      };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (!hostname.includes(".")) {
      return {
        valid: false,
        normalizedUrl: "",
        hostname,
        storeName: "Unknown",
        supportedStore: false,
        reason: "Enter a valid store domain (for example, amazon.in or flipkart.com).",
      };
    }

    const supportedStore = hostname in SUPPORTED_STORES;
    const storeName = SUPPORTED_STORES[hostname] ?? hostname;
    const normalizedUrl = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;

    return {
      valid: true,
      normalizedUrl,
      hostname,
      storeName,
      supportedStore,
    };
  } catch {
    return {
      valid: false,
      normalizedUrl: "",
      hostname: "",
      storeName: "Unknown",
      supportedStore: false,
      reason: "That doesn't look like a valid URL. Check and try again.",
    };
  }
}
