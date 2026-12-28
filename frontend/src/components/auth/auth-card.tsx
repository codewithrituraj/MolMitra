"use client";

import React from "react";
import Link from "next/link";
import { IndianRupee, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";

interface AuthCardProps {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--background)] px-4 py-10 text-[var(--foreground)]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-lg">Molmitra</span>
          </Link>

          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle colour theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="rounded-2xl border bg-[var(--card)] p-6 text-[var(--card-foreground)] shadow-xs sm:p-7">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">{description}</p>
          <div className="mt-6">{children}</div>
        </div>

        {footer ? (
          <div className="mt-5 text-center text-sm text-[var(--muted-foreground)]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
