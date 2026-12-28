"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { formatINR } from "@/lib/format";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { AppShell } from "@/components/layout/app-shell";
import { useTheme, ThemePreference } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/molmitra/states";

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

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSessionInfo({
        email: data.session?.user?.email ?? null,
        userId: data.session?.user?.id ?? null,
        accessToken: data.session?.access_token ?? null,
      });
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
