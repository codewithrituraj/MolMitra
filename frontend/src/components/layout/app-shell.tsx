"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  GitCompareArrows,
  Bookmark,
  Bell,
  Inbox,
  Settings,
  Sun,
  Moon,
  IndianRupee,
  LogOut,
  LogIn,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchNotificationsFeed } from "@/lib/notifications-api";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, mobilePrimary: true },
  { href: "/explore", label: "Explore", icon: Compass, mobilePrimary: true },
  { href: "/compare", label: "Compare", icon: GitCompareArrows, mobilePrimary: true },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark, mobilePrimary: true },
  { href: "/alerts", label: "Alerts", icon: Bell, mobilePrimary: true },
  { href: "/notifications", label: "Notifications", icon: Inbox, mobilePrimary: false },
  { href: "/settings", label: "Settings", icon: Settings, mobilePrimary: false },
] as const;

export function AppShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { toast } = useToast();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
      const token = data.session?.access_token;
      if (token) {
        void fetchNotificationsFeed(token)
          .then((res) => setUnreadCount(res.unread_count))
          .catch(() => {
            // Ignore when backend is offline
          });
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => subscription.unsubscribe();
  }, [pathname]);

  const handleLogout = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
    toast({ title: "Logged out", tone: "info" });
    router.push("/login");
    router.refresh();
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:border-r md:bg-[var(--card)]">
        <div className="flex h-16 items-center justify-between border-b px-5">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-lg">Molmitra</span>
          </Link>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                    : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {item.href === "/notifications" && unreadCount > 0 ? (
                  <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary-foreground)] tabular-nums">
                    {unreadCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t p-3">
          {userEmail ? (
            <div className="px-3 py-1.5">
              <p className="truncate text-xs font-medium text-[var(--foreground)]">
                {userEmail}
              </p>
            </div>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start"
            onClick={toggleTheme}
            aria-label="Toggle colour theme"
          >
            {resolvedTheme === "dark" ? (
              <>
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>Light theme</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>Dark theme</span>
              </>
            )}
          </Button>
          {userEmail ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start text-[var(--muted-foreground)]"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{loggingOut ? "Logging out..." : "Log out"}</span>
            </Button>
          ) : (
            <Button asChild variant="ghost" className="w-full justify-start">
              <Link href={`/login?next=${encodeURIComponent(pathname)}`}>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Log in</span>
              </Link>
            </Button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-h-screen flex-col pb-20 md:pl-64 md:pb-0">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-[var(--card)]/95 px-4 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>Molmitra</span>
          </Link>

          <div className="flex items-center gap-1">
            <Link
              href="/notifications"
              aria-label="Notifications"
              className={cn(
                "relative flex h-11 w-11 items-center justify-center rounded-lg",
                pathname === "/notifications"
                  ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              )}
            >
              <Inbox className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-bold text-[var(--primary-foreground)] tabular-nums">
                  {unreadCount}
                </span>
              ) : null}
            </Link>
            <Link
              href="/settings"
              aria-label="Settings"
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-lg",
                pathname === "/settings"
                  ? "bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)]"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              )}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle colour theme"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
            {description ? (
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">{description}</p>
            ) : null}
          </div>
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-[var(--card)]/95 backdrop-blur md:hidden"
      >
        {NAV_ITEMS.filter((i) => i.mobilePrimary).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium",
                active
                  ? "text-[var(--primary)]"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
