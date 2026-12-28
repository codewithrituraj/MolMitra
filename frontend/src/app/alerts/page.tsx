"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bell, BellRing, Pencil, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/format";
import { subscribeBrowserPush } from "@/lib/notifications-api";
import { fetchProducts, ProductSummary } from "@/lib/products-api";
import { createClient } from "@/lib/supabase/client";
import {
  AlertItem,
  computeTargetPriceFromPercent,
  createAlertApi,
  deleteAlertApi,
  fetchAlertsApi,
  updateAlertApi,
} from "@/lib/watchlist-api";
import { AppShell } from "@/components/layout/app-shell";
import { TargetPriceEditor } from "@/components/molmitra/target-price-editor";
import { EmptyState, SkeletonCard } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

function AlertsContent() {
  const searchParams = useSearchParams();
  const initialProductParam = searchParams.get("product");
  const { toast } = useToast();

  const [catalog, setCatalog] = useState<ProductSummary[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [targetPrice, setTargetPrice] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState(0);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPushPrompt, setShowPushPrompt] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      const token = session?.access_token ?? null;
      setAccessToken(token);

      const prodRes = await fetchProducts({});
      setCatalog(prodRes.items);

      const initialProd =
        prodRes.items.find((p) => p.id === initialProductParam) ?? prodRes.items[0];
      if (initialProd) {
        setSelectedProductId(initialProd.id);
        setTargetPrice(computeTargetPriceFromPercent(initialProd.lowest_price_inr, 5));
      }

      if (token) {
        const alertsRes = await fetchAlertsApi(token);
        setAlerts(alertsRes.items);
      }
    } catch {
      toast({ title: "Could not load alerts", tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [initialProductParam, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedProduct =
    catalog.find((p) => p.id === selectedProductId) ?? catalog[0];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !Number.isFinite(targetPrice) || targetPrice <= 0) {
      toast({ title: "Enter a valid target price in ₹", tone: "error" });
      return;
    }

    if (accessToken) {
      try {
        const created = await createAlertApi(accessToken, {
          product_id: selectedProduct.id,
          target_price_inr: Math.round(targetPrice),
          notification_channel: "in_app",
        });
        setAlerts((prev) => [
          created,
          ...prev.filter((a) => a.product_id !== created.product_id),
        ]);
        toast({
          title: "Price alert saved",
          description: `Target set to ${formatINR(created.target_price_inr)}.`,
          tone: "success",
        });
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "default"
        ) {
          setShowPushPrompt(true);
        }
        return;
      } catch {
        toast({ title: "Could not save alert", tone: "error" });
        return;
      }
    }

    // Local preview fallback when Supabase session is absent
    const localAlert: AlertItem = {
      id: `local-alert-${Date.now()}`,
      user_id: "local",
      product_id: selectedProduct.id,
      product_name: selectedProduct.name,
      store_name: selectedProduct.lowest_store_name,
      current_price_inr: selectedProduct.lowest_price_inr,
      target_price_inr: Math.round(targetPrice),
      notification_channel: "in_app",
      is_active: true,
      triggered: selectedProduct.lowest_price_inr <= targetPrice,
      last_triggered_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_demo_data: true,
    };
    setAlerts((prev) => [
      localAlert,
      ...prev.filter((a) => a.product_id !== localAlert.product_id),
    ]);
    toast({
      title: "Price alert saved",
      description: `Target set to ${formatINR(localAlert.target_price_inr)}.`,
      tone: "success",
    });
  };

  const handleToggleActive = async (alert: AlertItem) => {
    if (accessToken) {
      try {
        const updated = await updateAlertApi(accessToken, alert.id, {
          is_active: !alert.is_active,
        });
        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? updated : a)));
        return;
      } catch {
        toast({ title: "Could not update alert", tone: "error" });
        return;
      }
    }
    setAlerts((prev) =>
      prev.map((a) => (a.id === alert.id ? { ...a, is_active: !a.is_active } : a))
    );
  };

  const handleSaveEdit = async (alert: AlertItem) => {
    if (!Number.isFinite(editTarget) || editTarget <= 0) {
      toast({ title: "Enter a valid target price", tone: "error" });
      return;
    }
    if (accessToken) {
      try {
        const updated = await updateAlertApi(accessToken, alert.id, {
          target_price_inr: Math.round(editTarget),
        });
        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? updated : a)));
      } catch {
        toast({ title: "Could not update alert", tone: "error" });
        return;
      }
    } else {
      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alert.id ? { ...a, target_price_inr: Math.round(editTarget) } : a
        )
      );
    }
    setEditingId(null);
    toast({ title: "Alert target updated", tone: "success" });
  };

  const handleDelete = async (alert: AlertItem) => {
    if (accessToken) {
      try {
        await deleteAlertApi(accessToken, alert.id);
      } catch {
        toast({ title: "Could not delete alert", tone: "error" });
        return;
      }
    }
    setAlerts((prev) => prev.filter((a) => a.id !== alert.id));
    toast({ title: "Alert removed", tone: "info" });
  };

  return (
    <AppShell
      title="Price Alerts"
      description="Create, edit, or pause target-price alerts using the slider or quick 5% / 10% options (Demo data)."
    >
      <div className="space-y-6">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Create a target-price alert</h2>
            <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
              Demo data
            </span>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="alert-product"
                className="block text-xs font-medium text-[var(--muted-foreground)]"
              >
                Product
              </label>
              <select
                id="alert-product"
                value={selectedProductId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedProductId(nextId);
                  const found = catalog.find((p) => p.id === nextId);
                  if (found) {
                    setTargetPrice(
                      computeTargetPriceFromPercent(found.lowest_price_inr, 5)
                    );
                  }
                }}
                className="mt-1.5 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
              >
                {catalog.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatINR(p.lowest_price_inr)})
                  </option>
                ))}
              </select>
            </div>

            {selectedProduct ? (
              <TargetPriceEditor
                idPrefix="alert-create"
                currentPrice={selectedProduct.lowest_price_inr}
                value={targetPrice}
                onChange={setTargetPrice}
              />
            ) : null}

            <div className="flex justify-end">
              <Button type="submit" disabled={!selectedProduct}>
                Save alert
              </Button>
            </div>
          </div>
        </form>

        {/* Contextual Web Push Permission Prompt (only shown after creating an alert) */}
        {showPushPrompt ? (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] p-5 text-[var(--primary-soft-foreground)] sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <BellRing className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">
                  Get instant browser alerts when this price drops
                </p>
                <p className="mt-0.5 text-xs opacity-90">
                  We only notify you when your target price is reached — no spam or
                  promotional messages. You can turn this off anytime in Settings.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowPushPrompt(false)}
              >
                Not now
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  void (async () => {
                    if (!accessToken) {
                      setShowPushPrompt(false);
                      return;
                    }
                    try {
                      await subscribeBrowserPush(accessToken);
                      toast({
                        title: "Browser push enabled",
                        tone: "success",
                      });
                    } catch (err) {
                      toast({
                        title: "Could not enable push",
                        description:
                          err instanceof Error ? err.message : "Permission declined.",
                        tone: "info",
                      });
                    } finally {
                      setShowPushPrompt(false);
                    }
                  })();
                }}
              >
                Enable push
              </Button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-3">
            <SkeletonCard />
          </div>
        ) : alerts.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" aria-hidden="true" />}
            title="No target alerts yet"
            description="Pick any product above and choose 5% off, 10% off, or your own ₹ target."
          />
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-2xl border bg-[var(--card)] p-5 text-[var(--card-foreground)]"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[var(--muted-foreground)]">
                        {alert.store_name}
                      </span>
                      <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                        Demo data
                      </span>
                      {alert.triggered ? (
                        <span className="rounded-full bg-[var(--price-drop-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--price-drop)]">
                          Target reached
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold sm:text-base">
                      {alert.product_name}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] tabular-nums">
                      Current:{" "}
                      <strong className="text-[var(--foreground)]">
                        {formatINR(alert.current_price_inr)}
                      </strong>
                      {" · "}
                      Target:{" "}
                      <strong className="text-[var(--primary)]">
                        {formatINR(alert.target_price_inr)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={alert.is_active ? "soft" : "outline"}
                      onClick={() => void handleToggleActive(alert)}
                    >
                      {alert.is_active ? "Active" : "Paused"}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Edit alert for ${alert.product_name}`}
                      onClick={() => {
                        setEditingId(editingId === alert.id ? null : alert.id);
                        setEditTarget(alert.target_price_inr);
                      }}
                    >
                      <Pencil className="h-4 w-4 text-[var(--muted-foreground)]" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete alert for ${alert.product_name}`}
                      onClick={() => void handleDelete(alert)}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--muted-foreground)]" />
                    </Button>
                  </div>
                </div>

                {editingId === alert.id ? (
                  <div className="mt-4 rounded-xl bg-[var(--muted)] p-4">
                    <TargetPriceEditor
                      idPrefix={`edit-${alert.id}`}
                      currentPrice={alert.current_price_inr}
                      value={editTarget}
                      onChange={setEditTarget}
                    />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleSaveEdit(alert)}
                      >
                        Update alert
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function AlertsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
      <AlertsContent />
    </Suspense>
  );
}
