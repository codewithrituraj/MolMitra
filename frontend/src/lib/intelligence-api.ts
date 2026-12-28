/**
 * Typed client for Phase 7 Price Intelligence & Ask Molmitra.
 */

export interface DealEvidence {
  current_price_inr: number;
  lowest_price_90d: number;
  average_price_90d: number;
  highest_price_90d: number;
  diff_vs_avg_pct: number;
  history_points_count: number;
}

export interface TrendEstimate {
  label: string;
  direction: "drop" | "rise" | "stable";
  note: string;
  is_estimate: boolean;
}

export interface DealVerdict {
  label:
    | "Great price"
    | "Good price"
    | "Average price"
    | "Relatively expensive"
    | "Not enough data";
  reason: string;
  evidence: DealEvidence;
  trend_estimate: TrendEstimate;
}

export interface DiscountCheck {
  mrp_inr: number;
  current_price_inr: number;
  claimed_discount_pct: number;
  actual_vs_avg_pct: number;
  verdict: "Genuine discount" | "Typical price" | "Inflated MRP claim";
  explanation: string;
}

export interface CheaperAlternative {
  id: string;
  name: string;
  brand: string;
  variant: string;
  lowest_price_inr: number;
  lowest_store_name: string;
  savings_inr: number;
  shared_specs: string[];
  is_demo_data: boolean;
}

export interface ProductIntelligenceResponse {
  product_id: string;
  verdict: DealVerdict;
  discount_check: DiscountCheck;
  alternatives: CheaperAlternative[];
  is_demo_data: boolean;
}

export interface AskMolmitraResponse {
  answer: string;
  grounded_on_stored_data: boolean;
  used_gemini: boolean;
  is_demo_data: boolean;
}

export const SUGGESTED_ASK_QUESTIONS = [
  "Is this a good price right now?",
  "Is the MRP discount real?",
  "Are there cheaper alternatives?",
  "What is the recent trend estimate?",
] as const;

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export async function fetchProductIntelligence(
  productId: string
): Promise<ProductIntelligenceResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/intelligence`,
    { cache: "no-store" }
  );
  if (!res.ok) {
    throw new Error(`Could not load price intelligence (HTTP ${res.status}).`);
  }
  return res.json();
}

export async function askMolmitraApi(
  productId: string,
  question: string,
  accessToken: string
): Promise<AskMolmitraResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/ask`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ question }),
    }
  );
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.detail || `Ask Molmitra failed (HTTP ${res.status}).`);
  }
  return body as AskMolmitraResponse;
}
