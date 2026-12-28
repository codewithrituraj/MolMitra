/**
 * Typed client and pure helpers for Phase 3 Product Management APIs.
 */

export type ProductSortOption = "relevance" | "price_asc" | "price_desc" | "drop_desc";
export type HistoryPeriod = "7d" | "30d" | "90d";

export interface PeriodStats {
  period: string;
  days: number;
  has_data: boolean;
  current_price: number | null;
  lowest_price: number | null;
  lowest_date: string | null;
  highest_price: number | null;
  average_price: number | null;
  change_amount: number;
  change_percent: number;
  direction: "drop" | "rise" | "stable";
  summary: string;
}

export interface ProductPricesResponse {
  product_id: string;
  product_name: string;
  lowest_price_inr: number | null;
  lowest_store_name: string | null;
  available: boolean;
  listings: StoreListingItem[];
  last_checked_at: string | null;
  is_demo_data: boolean;
}

export interface ProductHistoryResponse {
  product_id: string;
  period: HistoryPeriod;
  points: PriceHistoryPoint[];
  stats: PeriodStats;
  last_checked_at: string | null;
  is_demo_data: boolean;
}

export interface StoreListingItem {
  store_name: string;
  product_url: string;
  current_price_inr: number;
  mrp_inr: number;
  shipping_cost_inr: number;
  effective_price_inr: number;
  availability_status: string;
  is_demo_data: boolean;
}

export interface PriceHistoryPoint {
  date: string;
  price: number;
  store_name?: string | null;
}

export interface ProductSummary {
  id: string;
  name: string;
  normalized_name: string;
  brand: string;
  model_number: string;
  variant: string;
  category: string;
  lowest_price_inr: number;
  lowest_store_name: string;
  previous_price_inr: number;
  lowest_price_90d: number;
  highest_price_90d: number;
  average_price_90d: number;
  is_demo_data: boolean;
}

export interface ProductDetail extends ProductSummary {
  specifications: Record<string, string>;
  listings: StoreListingItem[];
  history: PriceHistoryPoint[];
}

export interface PendingListing {
  id: string;
  user_id: string;
  product_url: string;
  normalized_url: string;
  store_name: string;
  product_name: string;
  brand: string;
  model_number: string;
  variant: string;
  category: string;
  entered_price_inr: number | null;
  notes: string;
  status: string;
  created_at: string;
}

export interface TrackProductInput {
  url: string;
  product_name: string;
  brand?: string;
  model_number?: string;
  variant?: string;
  category?: string;
  entered_price_inr?: number;
  notes?: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export function buildSearchSuggestions(
  products: ProductSummary[],
  query: string,
  limit = 6
): ProductSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return products
    .filter((p) =>
      `${p.name} ${p.brand} ${p.model_number} ${p.variant} ${p.category}`
        .toLowerCase()
        .includes(q)
    )
    .slice(0, limit);
}

export async function fetchProducts(params: {
  q?: string;
  category?: string;
  sort?: ProductSortOption;
}): Promise<{ items: ProductSummary[]; total: number; is_demo_data: boolean }> {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set("q", params.q.trim());
  if (params.category && params.category !== "All") {
    search.set("category", params.category);
  }
  if (params.sort) search.set("sort", params.sort);

  const res = await fetch(`${API_BASE_URL}/api/products?${search.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Could not load products (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function fetchProductById(id: string): Promise<ProductDetail> {
  const res = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  if (res.status === 404) {
    throw new Error("Product not found.");
  }
  if (!res.ok) {
    throw new Error(`Could not load product details (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function submitTrackedProduct(
  input: TrackProductInput,
  accessToken: string
): Promise<PendingListing> {
  const res = await fetch(`${API_BASE_URL}/api/products/track`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.detail || `Could not save submission (HTTP ${res.status}).`);
  }
  return body as PendingListing;
}

export async function fetchMyPendingListings(
  accessToken: string
): Promise<{ items: PendingListing[]; total: number }> {
  const res = await fetch(`${API_BASE_URL}/api/products/pending`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Could not load pending submissions (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function fetchProductPrices(
  id: string
): Promise<ProductPricesResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/products/${encodeURIComponent(id)}/prices`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    throw new Error(`Could not load store prices (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function fetchProductHistory(
  id: string,
  period: HistoryPeriod = "30d"
): Promise<ProductHistoryResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/products/${encodeURIComponent(id)}/history?period=${period}`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    throw new Error(`Could not load price history (HTTP ${res.status}).`);
  }
  return res.json();
}

export function formatLastChecked(isoString: string | null | undefined): string {
  if (!isoString) return "Last checked: just now";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Last checked: recently";
  return `Last checked: ${parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}
