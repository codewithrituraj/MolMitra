"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, validateEmail } from "@/lib/auth-utils";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const eErr = validateEmail(email);
    setEmailError(eErr);
    if (eErr) return;

    const supabase = createClient();
    if (!supabase) {
      setFormError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
      return;
    }

    setLoading(true);
    const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    setLoading(false);

    if (error) {
      setFormError(friendlyAuthError(error.message));
      return;
    }

    setSent(true);
  };

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email and we will send you a password reset link."
      footer={
        <Link href="/login" className="font-medium text-[var(--primary)] hover:underline">
          Back to log in
        </Link>
      }
    >
      {sent ? (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--price-drop-border)] bg-[var(--price-drop-bg)] p-4 text-sm">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--price-drop)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Reset link sent</p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              If an account exists for <strong>{email.trim()}</strong>, you will receive a
              password reset email shortly.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              className="mt-1.5 h-11 w-full rounded-xl border bg-[var(--background)] px-3.5 text-sm placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            />
            {emailError ? (
              <p id="forgot-email-error" className="mt-1.5 text-xs text-[var(--price-rise)]">
                {emailError}
              </p>
            ) : null}
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--price-rise-border)] bg-[var(--price-rise-bg)] p-3 text-xs text-[var(--price-rise)]"
            >
              {formError}
            </div>
          ) : null}

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Sending link...</span>
              </>
            ) : (
              <span>Send reset link</span>
            )}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
