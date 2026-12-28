/**
 * Typed client for Phase 6 Notifications, Preferences, Web Push, and Telegram.
 */

export interface NotificationItem {
  id: string;
  user_id: string;
  product_id: string;
  product_name: string;
  title: string;
  message: string;
  new_price_inr: number;
  target_price_inr: number;
  product_url: string;
  is_read: boolean;
  is_demo_data: boolean;
  created_at: string;
}

export interface DeliveryRecord {
  id: string;
  channel: "in_app" | "email" | "push" | "telegram";
  status: "pending" | "sent" | "failed" | "skipped";
  attempts: number;
  last_error?: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  in_app_enabled: boolean;
  email_enabled: boolean;
  push_enabled: boolean;
  telegram_enabled: boolean;
  email_address: string | null;
}

export interface TelegramLinkRecord {
  user_id: string;
  is_linked: boolean;
  telegram_username: string | null;
  chat_id: string | null;
  verification_code: string | null;
  code_expires_at: string | null;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function fetchNotificationsFeed(accessToken: string): Promise<{
  items: NotificationItem[];
  unread_count: number;
  deliveries: DeliveryRecord[];
}> {
  const res = await fetch(`${API_BASE_URL}/api/notifications`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load notifications (HTTP ${res.status}).`);
  return res.json();
}

export async function markNotificationReadApi(
  accessToken: string,
  id: string
): Promise<NotificationItem> {
  const res = await fetch(
    `${API_BASE_URL}/api/notifications/${encodeURIComponent(id)}/read`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw new Error(`Could not mark read (HTTP ${res.status}).`);
  return res.json();
}

export async function markAllNotificationsReadApi(
  accessToken: string
): Promise<void> {
  await fetch(`${API_BASE_URL}/api/notifications/read-all`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export async function fetchNotificationPreferences(
  accessToken: string
): Promise<NotificationPreferences> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/preferences`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load preferences (HTTP ${res.status}).`);
  return res.json();
}

export async function updateNotificationPreferences(
  accessToken: string,
  payload: Partial<NotificationPreferences>
): Promise<NotificationPreferences> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/preferences`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Could not save preferences (HTTP ${res.status}).`);
  return res.json();
}

export async function unsubscribeAllApi(
  accessToken: string
): Promise<NotificationPreferences> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/unsubscribe-all`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Could not unsubscribe (HTTP ${res.status}).`);
  return res.json();
}

export async function subscribeBrowserPush(accessToken: string): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Browser push is not supported in this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Browser notification permission was not granted.");
  }

  const reg = await navigator.serviceWorker.register("/sw.js");
  const vapidRes = await fetch(`${API_BASE_URL}/api/notifications/push/vapid-key`);
  const { public_key } = (await vapidRes.json()) as { public_key: string };
  if (!public_key) {
    throw new Error("Server VAPID public key is not configured yet.");
  }

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(public_key),
  });
  const json = sub.toJSON();
  const res = await fetch(`${API_BASE_URL}/api/notifications/push/subscribe`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh ?? "",
      auth: json.keys?.auth ?? "",
      user_agent: navigator.userAgent,
    }),
  });
  if (!res.ok) throw new Error(`Could not save push subscription (HTTP ${res.status}).`);
}

export async function fetchTelegramStatus(
  accessToken: string
): Promise<TelegramLinkRecord> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/telegram`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load Telegram status (HTTP ${res.status}).`);
  return res.json();
}

export async function generateTelegramCodeApi(
  accessToken: string
): Promise<TelegramLinkRecord> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/telegram/link-code`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Could not generate code (HTTP ${res.status}).`);
  return res.json();
}

export async function unlinkTelegramApi(
  accessToken: string
): Promise<TelegramLinkRecord> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/telegram/unlink`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Could not unlink Telegram (HTTP ${res.status}).`);
  return res.json();
}

export async function triggerTestAlertApi(
  accessToken: string,
  productId = "macbook-air-m3-16-512"
): Promise<{ triggered: boolean; deliveries: DeliveryRecord[] }> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/test-alert`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ product_id: productId }),
  });
  if (!res.ok) throw new Error(`Could not trigger test alert (HTTP ${res.status}).`);
  return res.json();
}
