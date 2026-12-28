/**
 * Typed Watchlist & Alerts API client + pure target-price helpers.
 */

export interface WatchlistItem {
  id: string;
  user_id: string;
  product_id: string;
  product_name: string;
  brand: string;
  variant: string;
  category: string;
  store_name: string;
  current_price_inr: number;
  previous_price_inr: number;
  target_price_inr: number | null;
  change_amount: number;
  change_percent: number;
  direction: "drop" | "rise" | "stable";
  lowest_price_90d: number;
  highest_price_90d: number;
  average_price_90d: number;
  is_demo_data: boolean;
  created_at: string;
}

export interface AlertItem {
  id: string;
  user_id: string;
  product_id: string;
  product_name: string;
  store_name: string;
  current_price_inr: number;
  target_price_inr: number;
  notification_channel: "in_app" | "email" | "both";
  is_active: boolean;
  triggered: boolean;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
  is_demo_data: boolean;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export function computeTargetPriceFromPercent(
  currentPrice: number,
  discountPercent: 5 | 10 | number
): number {
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) return 0;
  const raw = currentPrice * (1 - discountPercent / 100);
  return Math.max(1, Math.round(raw / 100) * 100 || Math.round(raw));
}

export function sortDropsFirst<
  T extends { direction: "drop" | "rise" | "stable"; change_percent: number },
>(items: T[]): T[] {
  const rank = (d: "drop" | "rise" | "stable") =>
    d === "drop" ? 0 : d === "stable" ? 1 : 2;
  return [...items].sort((a, b) => {
    const r = rank(a.direction) - rank(b.direction);
    if (r !== 0) return r;
    return a.change_percent - b.change_percent;
  });
}

export async function fetchWatchlist(
  accessToken: string
): Promise<{ items: WatchlistItem[]; total: number }> {
  const res = await fetch(`${API_BASE_URL}/api/watchlist`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load watchlist (HTTP ${res.status}).`);
  return res.json();
}

export async function addWatchlistApi(
  accessToken: string,
  productId: string,
  targetPriceInr?: number | null
): Promise<WatchlistItem> {
  const res = await fetch(`${API_BASE_URL}/api/watchlist`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      product_id: productId,
      target_price_inr: targetPriceInr ?? null,
    }),
  });
  if (!res.ok) throw new Error(`Could not add to watchlist (HTTP ${res.status}).`);
  return res.json();
}

export async function updateWatchlistTargetApi(
  accessToken: string,
  productId: string,
  targetPriceInr: number | null
): Promise<WatchlistItem> {
  const res = await fetch(
    `${API_BASE_URL}/api/watchlist/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ target_price_inr: targetPriceInr }),
    }
  );
  if (!res.ok) throw new Error(`Could not update target price (HTTP ${res.status}).`);
  return res.json();
}

export async function removeWatchlistApi(
  accessToken: string,
  productId: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/watchlist/${encodeURIComponent(productId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Could not remove from watchlist (HTTP ${res.status}).`);
  }
}

export async function fetchAlertsApi(
  accessToken: string
): Promise<{ items: AlertItem[]; total: number }> {
  const res = await fetch(`${API_BASE_URL}/api/alerts`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load alerts (HTTP ${res.status}).`);
  return res.json();
}

export async function createAlertApi(
  accessToken: string,
  payload: {
    product_id: string;
    target_price_inr: number;
    notification_channel?: "in_app" | "email" | "both";
  }
): Promise<AlertItem> {
  const res = await fetch(`${API_BASE_URL}/api/alerts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Could not create alert (HTTP ${res.status}).`);
  return res.json();
}

export async function updateAlertApi(
  accessToken: string,
  alertId: string,
  payload: {
    target_price_inr?: number;
    is_active?: boolean;
    notification_channel?: "in_app" | "email" | "both";
  }
): Promise<AlertItem> {
  const res = await fetch(
    `${API_BASE_URL}/api/alerts/${encodeURIComponent(alertId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) throw new Error(`Could not update alert (HTTP ${res.status}).`);
  return res.json();
}

export async function deleteAlertApi(
  accessToken: string,
  alertId: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/alerts/${encodeURIComponent(alertId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Could not delete alert (HTTP ${res.status}).`);
  }
}
