import {
  DemoAlert,
  DemoNotification,
  INITIAL_DEMO_ALERTS,
  INITIAL_DEMO_NOTIFICATIONS,
  INITIAL_WATCHLIST_IDS,
} from "./demo-data";

const WATCHLIST_KEY = "molmitra_watchlist_v1";
const ALERTS_KEY = "molmitra_alerts_v1";
const NOTIFICATIONS_KEY = "molmitra_notifications_v1";
const RECENTLY_VIEWED_KEY = "molmitra_recently_viewed_v1";

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/storage errors in private browsing
  }
}

export function loadWatchlistIds(): string[] {
  return safeRead<string[]>(WATCHLIST_KEY, INITIAL_WATCHLIST_IDS);
}

export function saveWatchlistIds(ids: string[]): void {
  safeWrite(WATCHLIST_KEY, ids);
}

export function loadAlerts(): DemoAlert[] {
  return safeRead<DemoAlert[]>(ALERTS_KEY, INITIAL_DEMO_ALERTS);
}

export function saveAlerts(alerts: DemoAlert[]): void {
  safeWrite(ALERTS_KEY, alerts);
}

export function loadNotifications(): DemoNotification[] {
  return safeRead<DemoNotification[]>(NOTIFICATIONS_KEY, INITIAL_DEMO_NOTIFICATIONS);
}

export function saveNotifications(notifications: DemoNotification[]): void {
  safeWrite(NOTIFICATIONS_KEY, notifications);
}

export function loadRecentlyViewedIds(): string[] {
  return safeRead<string[]>(RECENTLY_VIEWED_KEY, []);
}

export function recordRecentlyViewed(productId: string): string[] {
  const existing = loadRecentlyViewedIds().filter((id) => id !== productId);
  const next = [productId, ...existing].slice(0, 8);
  safeWrite(RECENTLY_VIEWED_KEY, next);
  return next;
}
