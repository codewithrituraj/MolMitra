"use client";

import React, { useEffect, useState } from "react";
import { Bell, Trash2 } from "lucide-react";
import { DEMO_PRODUCTS, DemoAlert } from "@/lib/demo-data";
import { formatINR } from "@/lib/format";
import { loadAlerts, saveAlerts } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<DemoAlert[]>([]);
  const [selectedProductId, setSelectedProductId] = useState(DEMO_PRODUCTS[0].id);
  const [targetInput, setTargetInput] = useState("120000");
  const { toast } = useToast();

  useEffect(() => {
    setAlerts(loadAlerts());
  }, []);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(targetInput);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast({
        title: "Invalid target price",
        description: "Enter a positive amount in ₹.",
        tone: "error",
      });
      return;
    }

    const newAlert: DemoAlert = {
      id: `alert-${Date.now()}`,
      productId: selectedProductId,
      targetPrice: Math.round(numeric),
      active: true,
      createdAt: new Date().toISOString().slice(0, 10),
      isDemoData: true,
    };

    const next = [newAlert, ...alerts.filter((a) => a.productId !== selectedProductId)];
    setAlerts(next);
    saveAlerts(next);
    toast({
      title: "Price alert saved",
      description: `We will notify you when it reaches ${formatINR(newAlert.targetPrice)} (Demo data).`,
      tone: "success",
    });
  };

  const toggleAlert = (id: string) => {
    const next = alerts.map((a) => (a.id === id ? { ...a, active: !a.active } : a));
    setAlerts(next);
    saveAlerts(next);
  };

  const removeAlert = (id: string) => {
    const next = alerts.filter((a) => a.id !== id);
    setAlerts(next);
    saveAlerts(next);
    toast({ title: "Alert removed", tone: "info" });
  };

  return (
    <AppShell
      title="Price Alerts"
      description="Set your target price and avoid checking every day (Demo data)."
    >
      <div className="space-y-6">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border bg-[var(--card)] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Create a target alert</h2>
            <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
              Demo data
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="alert-product" className="block text-xs font-medium text-[var(--muted-foreground)]">
                Product
              </label>
              <select
                id="alert-product"
                value={selectedProductId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedProductId(id);
                  const found = DEMO_PRODUCTS.find((p) => p.id === id);
                  if (found) setTargetInput(String(found.lowestPrice90d));
                }}
                className="mt-1.5 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm"
              >
                {DEMO_PRODUCTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({formatINR(p.currentPrice)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="alert-target" className="block text-xs font-medium text-[var(--muted-foreground)]">
                Target price (₹)
              </label>
              <input
                id="alert-target"
                type="number"
                min={1}
                step={100}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border bg-[var(--background)] px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button type="submit">Save alert</Button>
          </div>
        </form>

        {alerts.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" aria-hidden="true" />}
            title="No active price alerts"
            description="Pick any product above and set the ₹ price you are comfortable paying."
          />
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => {
              const product = DEMO_PRODUCTS.find((p) => p.id === alert.productId);
              if (!product) return null;
              return (
                <div
                  key={alert.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border bg-[var(--card)] p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--muted-foreground)]">
                        {product.storeName}
                      </span>
                      <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                        Demo data
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold sm:text-base">
                      {product.title}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)] tabular-nums">
                      Current: <strong className="text-[var(--foreground)]">{formatINR(product.currentPrice)}</strong>
                      {" · "}
                      Target: <strong className="text-[var(--primary)]">{formatINR(alert.targetPrice)}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={alert.active ? "soft" : "outline"}
                      onClick={() => toggleAlert(alert.id)}
                    >
                      {alert.active ? "Active" : "Paused"}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete alert for ${product.title}`}
                      onClick={() => removeAlert(alert.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--muted-foreground)]" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
