"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError, validatePassword } from "@/lib/auth-utils";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const pErr = validatePassword(password);
    const cErr = password !== confirm ? "Passwords do not match." : null;
    setPasswordError(pErr);
    setConfirmError(cErr);
    if (pErr || cErr) return;

    const supabase = createClient();
    if (!supabase) {
      setFormError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setFormError(friendlyAuthError(error.message));
      return;
    }

    toast({
      title: "Password updated",
      description: "You can now use your new password.",
      tone: "success",
    });
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <AuthCard
      title="Choose a new password"
      description="Enter a new password for your Molmitra account."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <PasswordInput
          id="reset-password"
          label="New password"
          value={password}
          onChange={(val) => {
            setPassword(val);
            if (passwordError) setPasswordError(null);
          }}
          autoComplete="new-password"
          error={passwordError}
        />

        <PasswordInput
          id="reset-confirm"
          label="Confirm new password"
          value={confirm}
          onChange={(val) => {
            setConfirm(val);
            if (confirmError) setConfirmError(null);
          }}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          error={confirmError}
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
              <span>Updating password...</span>
            </>
          ) : (
            <span>Update password</span>
          )}
        </Button>
      </form>
    </AuthCard>
  );
}
