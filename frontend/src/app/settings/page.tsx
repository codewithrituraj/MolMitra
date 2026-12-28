"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, RefreshCw, ShieldCheck } from "lucide-react";
import { formatINR } from "@/lib/format";
import {
  fetchNotificationPreferences,
  fetchTelegramStatus,
  generateTelegramCodeApi,
  NotificationPreferences,
  subscribeBrowserPush,
  TelegramLinkRecord,
  unlinkTelegramApi,
  unsubscribeAllApi,
  updateNotificationPreferences,
} from "@/lib/notifications-api";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { AppShell } from "@/components/layout/app-shell";
import { useTheme, ThemePreference } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/molmitra/states";
import { useToast } from "@/components/ui/toast";

interface HealthPayload {
  status: string;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [healthState, setHealthState] = useState<
    | { kind: "loading" }
    | { kind: "ok"; data: HealthPayload; latencyMs: number }
    | { kind: "error"; message: string }
  >({ kind: "loading" });

  const [sessionInfo, setSessionInfo] = useState<{
    email: string | null;
    userId: string | null;
    accessToken: string | null;
  }>({ email: null, userId: null, accessToken: null });
  const [authVerifyResult, setAuthVerifyResult] = useState<string | null>(null);
  const [verifyingAuth, setVerifyingAuth] = useState(false);

  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [telegram, setTelegram] = useState<TelegramLinkRecord | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    void supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token ?? null;
      setSessionInfo({
        email: data.session?.user?.email ?? null,
        userId: data.session?.user?.id ?? null,
        accessToken: token,
      });
      if (token) {
        try {
          const [p, tg] = await Promise.all([
            fetchNotificationPreferences(token),
            fetchTelegramStatus(token),
          ]);
          setPrefs(p);
          setEmailInput(p.email_address ?? data.session?.user?.email ?? "");
          setTelegram(tg);
        } catch {
          // Ignore when backend is offline
        }
      }
    });
  }, []);

  const verifyWithBackend = async () => {
    if (!sessionInfo.accessToken) return;
    setVerifyingAuth(true);
    setAuthVerifyResult(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        headers: {
          Authorization: `Bearer ${sessionInfo.accessToken}`,
        },
      });
      const body = await res.json();
      if (!res.ok) {
        setAuthVerifyResult(`Rejected (${res.status}): ${body.detail ?? "Invalid token"}`);
      } else {
        setAuthVerifyResult(`Verified by FastAPI for ${body.email ?? body.id}`);
      }
    } catch {
      setAuthVerifyResult(`Could not reach FastAPI at ${API_BASE_URL}`);
    } finally {
      setVerifyingAuth(false);
    }
  };

  const checkHealth = useCallback(async () => {
    setHealthState({ kind: "loading" });
    const started = performance.now();
    try {
      const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`API returned HTTP ${res.status}`);
      }
      const data = (await res.json()) as HealthPayload;
      const latencyMs = Math.round(performance.now() - started);
      setHealthState({ kind: "ok", data, latencyMs });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to reach the FastAPI backend.";
      setHealthState({
        kind: "error",
        message: `${message}. Make sure FastAPI is running at ${API_BASE_URL}.`,
      });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const themeOptions: Array<{ value: ThemePreference; label: string }> = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "System" },
  ];

  return (
    <AppShell
      title="Settings"
      description="Manage appearance, formatting preferences, and backend connection status."
    >
      <div className="space-y-6">
        {/* Theme Preference */}
        <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
          <h2 className="text-base font-semibold">Appearance</h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Choose light, dark, or match your device theme.
          </p>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Theme preference">
            {themeOptions.map((opt) => (
              <Button
                key={opt.value}
                type="button"
                variant={theme === opt.value ? "default" : "outline"}
                size="sm"
                onClick={() => setTheme(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </section>

        {/* Indian Number Formatting */}
        <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
          <h2 className="text-base font-semibold">Currency &amp; Number Format</h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Molmitra formats all prices in Indian Rupees (INR) with tabular numerals.
          </p>
          <p className="mt-3 text-lg font-bold tabular-nums">
            Sample: {formatINR(124999)}
          </p>
        </section>

        {/* FastAPI Health Status */}
        <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Backend API Health</h2>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Endpoint: <code>{API_BASE_URL}/health</code>
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void checkHealth()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Recheck</span>
            </Button>
          </div>

          <div className="mt-4">
            {healthState.kind === "loading" ? (
              <Skeleton className="h-20 w-full rounded-xl" />
            ) : healthState.kind === "error" ? (
              <ErrorState
                title="FastAPI backend unreachable"
                description={healthState.message}
                onRetry={() => void checkHealth()}
                retryLabel="Retry check"
              />
            ) : (
              <div className="rounded-xl border border-[var(--price-drop-border)] bg-[var(--price-drop-bg)] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--price-drop)]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Connected ({healthState.data.status.toUpperCase()})</span>
                </div>
                <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Service</dt>
                    <dd className="mt-0.5 font-medium">{healthState.data.service}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Version</dt>
                    <dd className="mt-0.5 font-medium">{healthState.data.version}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Environment</dt>
                    <dd className="mt-0.5 font-medium">{healthState.data.environment}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted-foreground)]">Latency</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {healthState.latencyMs} ms
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </section>

        {/* Notification Channels & Easy Unsubscribe */}
        <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Notification Channels</h2>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Choose how Molmitra alerts you when a target price is reached.
              </p>
            </div>
            {sessionInfo.accessToken && prefs ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void (async () => {
                    if (!sessionInfo.accessToken) return;
                    const updated = await unsubscribeAllApi(sessionInfo.accessToken);
                    setPrefs(updated);
                    toast({ title: "Unsubscribed from all channels", tone: "info" });
                  })();
                }}
              >
                Unsubscribe all
              </Button>
            ) : null}
          </div>

          {!sessionInfo.accessToken || !prefs ? (
            <p className="mt-3 text-xs text-[var(--muted-foreground)]">
              Log in and ensure the FastAPI backend is connected to manage channels.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {/* 1. In-app */}
              <div className="flex items-center justify-between rounded-xl bg-[var(--muted)] px-4 py-3">
                <div>
                  <p className="text-sm font-medium">In-app notifications</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Shown in the Notifications tab with unread badge.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={prefs.in_app_enabled ? "default" : "outline"}
                  onClick={() => {
                    void updateNotificationPreferences(sessionInfo.accessToken!, {
                      in_app_enabled: !prefs.in_app_enabled,
                    }).then(setPrefs);
                  }}
                >
                  {prefs.in_app_enabled ? "On" : "Off"}
                </Button>
              </div>

              {/* 2. Email (Resend) */}
              <div className="rounded-xl bg-[var(--muted)] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">Email (Resend)</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Short price-drop alert emails with one-click unsubscribe.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={prefs.email_enabled ? "default" : "outline"}
                    onClick={() => {
                      void updateNotificationPreferences(sessionInfo.accessToken!, {
                        email_enabled: !prefs.email_enabled,
                        email_address: emailInput,
                      }).then(setPrefs);
                    }}
                  >
                    {prefs.email_enabled ? "On" : "Off"}
                  </Button>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    aria-label="Alert email address"
                    className="h-9 flex-1 rounded-lg border bg-[var(--background)] px-3 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void updateNotificationPreferences(sessionInfo.accessToken!, {
                        email_address: emailInput,
                      }).then((p) => {
                        setPrefs(p);
                        toast({ title: "Email updated", tone: "success" });
                      });
                    }}
                  >
                    Save
                  </Button>
                </div>
              </div>

              {/* 3. Browser Web Push */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--muted)] px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Browser Push (Web Push)</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Instant alerts via Service Worker even when the tab is closed.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={prefs.push_enabled ? "default" : "outline"}
                    onClick={() => {
                      void (async () => {
                        if (!sessionInfo.accessToken) return;
                        if (prefs.push_enabled) {
                          const p = await updateNotificationPreferences(
                            sessionInfo.accessToken,
                            { push_enabled: false }
                          );
                          setPrefs(p);
                          return;
                        }
                        try {
                          await subscribeBrowserPush(sessionInfo.accessToken);
                          const p = await fetchNotificationPreferences(
                            sessionInfo.accessToken
                          );
                          setPrefs(p);
                          toast({ title: "Browser push enabled", tone: "success" });
                        } catch (err) {
                          toast({
                            title: "Push setup failed",
                            description:
                              err instanceof Error ? err.message : "Check VAPID keys.",
                            tone: "error",
                          });
                        }
                      })();
                    }}
                  >
                    {prefs.push_enabled ? "On" : "Enable"}
                  </Button>
                </div>
              </div>

              {/* 4. Telegram Bot (one-time code) */}
              <div className="rounded-xl bg-[var(--muted)] px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">Telegram Bot</p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {telegram?.is_linked
                        ? `Linked${telegram.telegram_username ? ` (@${telegram.telegram_username})` : ""}`
                        : "Link your Telegram with a one-time code."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {telegram?.is_linked ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant={prefs.telegram_enabled ? "default" : "outline"}
                          onClick={() => {
                            void updateNotificationPreferences(sessionInfo.accessToken!, {
                              telegram_enabled: !prefs.telegram_enabled,
                            }).then(setPrefs);
                          }}
                        >
                          {prefs.telegram_enabled ? "On" : "Off"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void unlinkTelegramApi(sessionInfo.accessToken!).then((tg) => {
                              setTelegram(tg);
                              setPrefs((p) => (p ? { ...p, telegram_enabled: false } : p));
                              toast({ title: "Telegram unlinked", tone: "info" });
                            });
                          }}
                        >
                          Unlink
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void generateTelegramCodeApi(sessionInfo.accessToken!).then(
                            setTelegram
                          );
                        }}
                      >
                        Generate link code
                      </Button>
                    )}
                  </div>
                </div>

                {telegram?.verification_code && !telegram.is_linked ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-[var(--background)] px-3 py-2 text-xs">
                    <span>
                      Send <code>/start {telegram.verification_code}</code> to your
                      Molmitra Telegram bot (expires in 15 min).
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          `/start ${telegram.verification_code}`
                        );
                        toast({ title: "Copied command", tone: "info" });
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </section>

        {/* Supabase Auth Status */}
        <section className="rounded-2xl border bg-[var(--card)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Account &amp; Authentication</h2>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                {!isSupabaseConfigured()
                  ? "Supabase environment variables are not set yet."
                  : sessionInfo.email
                    ? `Signed in as ${sessionInfo.email}`
                    : "You are not signed in."}
              </p>
            </div>
            {sessionInfo.accessToken ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={verifyingAuth}
                onClick={() => void verifyWithBackend()}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{verifyingAuth ? "Verifying..." : "Verify token with FastAPI"}</span>
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link href="/login?next=/settings">Log in</Link>
              </Button>
            )}
          </div>
          {authVerifyResult ? (
            <p className="mt-3 text-xs font-medium text-[var(--muted-foreground)]">
              {authVerifyResult}
            </p>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
