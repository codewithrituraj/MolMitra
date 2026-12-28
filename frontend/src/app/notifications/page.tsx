"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, BellRing, CheckCheck, Inbox } from "lucide-react";
import { formatINR } from "@/lib/format";
import {
  DeliveryRecord,
  fetchNotificationsFeed,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  NotificationItem,
  triggerTestAlertApi,
} from "@/lib/notifications-api";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState, SkeletonCard } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingTest, setSendingTest] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      const token = session?.access_token ?? null;
      setAccessToken(token);

      if (token) {
        const feed = await fetchNotificationsFeed(token);
        setItems(feed.items);
        setDeliveries(feed.deliveries);
      }
    } catch {
      // Ignore if backend is offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    if (accessToken) {
      await markNotificationReadApi(accessToken, id).catch(() => {});
    }
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (accessToken) {
      await markAllNotificationsReadApi(accessToken).catch(() => {});
    }
  };

  const handleTestAlert = async () => {
    if (!accessToken) {
      toast({
        title: "Log in required",
        description: "Log in to test live alert delivery.",
        tone: "info",
      });
      return;
    }
    setSendingTest(true);
    try {
      const res = await triggerTestAlertApi(accessToken);
      await loadFeed();
      toast({
        title: res.triggered ? "Test alert triggered" : "Alert skipped",
        description: `Checked ${res.deliveries.length} channel(s).`,
        tone: "success",
      });
    } catch (err) {
      toast({
        title: "Could not send test alert",
        description: err instanceof Error ? err.message : "Backend error.",
        tone: "error",
      });
    } finally {
      setSendingTest(false);
    }
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <AppShell
      title="Notifications"
      description="Price-drop alerts across your enabled channels (Demo data)."
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--muted-foreground)]">
            {unreadCount} unread ·{" "}
            <Link href="/settings" className="text-[var(--primary)] hover:underline">
              Manage channels
            </Link>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sendingTest}
              onClick={() => void handleTestAlert()}
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
              <span>{sendingTest ? "Triggering..." : "Trigger test alert (Demo)"}</span>
            </Button>
            {unreadCount > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={() => void markAllRead()}>
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>Mark all read</span>
              </Button>
            ) : null}
          </div>
        </div>

        {loading ? (
          <SkeletonCard />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
            title="You are all caught up"
            description="When an active alert triggers (price drops to or below your target), it will appear here. Use 'Trigger test alert (Demo)' above to preview it."
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <article
                key={item.id}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-2xl border bg-[var(--card)] p-5 transition-colors sm:flex-row sm:items-start",
                  !item.is_read && "border-[var(--primary)]/40"
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--price-drop-bg)] text-[var(--price-drop)]">
                    <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold">{item.title}</h2>
                      {item.is_demo_data ? (
                        <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                          Demo data
                        </span>
                      ) : null}
                      {!item.is_read ? (
                        <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary-soft-foreground)]">
                          Unread
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-[var(--muted-foreground)] tabular-nums">
                      New price: <strong className="text-[var(--foreground)]">{formatINR(item.new_price_inr)}</strong>
                      {" · "}
                      Target: {formatINR(item.target_price_inr)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <Link
                        href={item.product_url}
                        className="inline-flex items-center gap-1 font-medium text-[var(--primary)] hover:underline"
                      >
                        <span>View product</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <span className="text-[var(--muted-foreground)]">
                        {new Date(item.created_at).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {!item.is_read ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void markRead(item.id)}
                  >
                    Mark read
                  </Button>
                ) : null}
              </article>
            ))}
          </div>
        )}

        {deliveries.length > 0 ? (
          <section className="rounded-2xl border bg-[var(--card)] p-5">
            <h2 className="text-sm font-semibold">Recent channel deliveries</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {deliveries.slice(0, 8).map((del) => (
                <li
                  key={del.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--muted)] px-3 py-2"
                >
                  <span className="font-medium capitalize">
                    {del.channel.replace("_", "-")}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--muted-foreground)]">
                      Attempts: {del.attempts}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium",
                        del.status === "sent"
                          ? "bg-[var(--price-drop-bg)] text-[var(--price-drop)]"
                          : del.status === "failed"
                            ? "bg-[var(--price-rise-bg)] text-[var(--price-rise)]"
                            : "bg-[var(--card)] text-[var(--muted-foreground)]"
                      )}
                    >
                      {del.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
