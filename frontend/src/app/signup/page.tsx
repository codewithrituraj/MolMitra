"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  friendlyAuthError,
  sanitizeRedirectPath,
  validateEmail,
  validatePassword,
} from "@/lib/auth-utils";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    setEmailError(eErr);
    setPasswordError(pErr);
    if (eErr || pErr) return;

    const supabase = createClient();
    if (!supabase) {
      setFormError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
      return;
    }

    setLoading(true);
    const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
      nextPath
    )}`;

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: callbackUrl,
      },
    });
    setLoading(false);

    if (error) {
      setFormError(friendlyAuthError(error.message));
      return;
    }

    if (data.session) {
      router.push(nextPath);
      router.refresh();
      return;
    }

    setConfirmationSent(true);
  };

  return (
    <AuthCard
      title="Create your account"
      description="Start tracking prices calmly across Indian stores."
      footer={
        <span>
          Already have an account?{" "}
          <Link
            href={
              nextPath !== "/dashboard"
                ? `/login?next=${encodeURIComponent(nextPath)}`
                : "/login"
            }
            className="font-medium text-[var(--primary)] hover:underline"
          >
            Log in
          </Link>
        </span>
      }
    >
      {confirmationSent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[var(--price-drop-border)] bg-[var(--price-drop-bg)] p-4 text-sm">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--price-drop)]"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Check your inbox</p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                We sent a confirmation link to <strong>{email.trim()}</strong>. Click the
                link to activate your account and continue.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Back to log in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-[var(--muted-foreground)]"
            >
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "signup-email-error" : undefined}
              className="mt-1.5 h-11 w-full rounded-xl border bg-[var(--background)] px-3.5 text-sm placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            />
            {emailError ? (
              <p id="signup-email-error" className="mt-1.5 text-xs text-[var(--price-rise)]">
                {emailError}
              </p>
            ) : null}
          </div>

          <PasswordInput
            id="signup-password"
            label="Password"
            value={password}
            onChange={(val) => {
              setPassword(val);
              if (passwordError) setPasswordError(null);
            }}
            autoComplete="new-password"
            error={passwordError}
          />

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
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create account</span>
            )}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
      <SignupForm />
    </Suspense>
  );
}
