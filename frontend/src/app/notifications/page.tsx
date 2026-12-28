"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, CheckCheck, Inbox, Info } from "lucide-react";
import { DemoNotification } from "@/lib/demo-data";
import { loadNotifications, saveNotifications } from "@/lib/storage";
import { AppShell } from "@/components/layout/app-shell";
import { EmptyState } from "@/components/molmitra/states";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const [items, setItems] = useState<DemoNotification[]>([]);

  useEffect(() => {
    setItems(loadNotifications());
  }, []);

  const markRead = (id: string) => {
    const next = items.map((n) => (n.id === id ? { ...n, read: true } : n));
    setItems(next);
    saveNotifications(next);
  };

  const markAllRead = () => {
    const next = items.map((n) => ({ ...n, read: true }));
    setItems(next);
    saveNotifications(next);
  };

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <AppShell
      title="Notifications"
      description="Quiet updates when tracked prices move meaningfully (Demo data)."
    >
      <div className="space-y-4">
        {items.length > 0 ? (
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--muted-foreground)]">
              {unreadCount} unread
            </p>
            {unreadCount > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={markAllRead}>
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                <span>Mark all read</span>
              </Button>
            ) : null}
          </div>
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
            title="You are all caught up"
            description="Price drop updates and alert summaries will appear here."
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <article
                key={item.id}
                className={cn(
                  "flex items-start justify-between gap-4 rounded-2xl border bg-[var(--card)] p-5 transition-colors",
                  !item.read && "border-[var(--primary)]/40"
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      item.type === "drop"
                        ? "bg-[var(--price-drop-bg)] text-[var(--price-drop)]"
                        : "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                    )}
                  >
                    {item.type === "drop" ? (
                      <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Info className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold">{item.title}</h2>
                      <span className="rounded-md bg-[var(--muted)] px-2 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                        Demo data
                      </span>
                      {!item.read ? (
                        <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary-soft-foreground)]">
                          Unread
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                      {item.message}
                    </p>
                    <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                      {item.timestamp}
                    </p>
                  </div>
                </div>

                {!item.read ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => markRead(item.id)}
                  >
                    Mark read
                  </Button>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
