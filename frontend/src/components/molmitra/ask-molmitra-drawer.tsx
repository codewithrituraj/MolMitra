"use client";

import React, { useState } from "react";
import { Loader2, MessageSquare, Send, X } from "lucide-react";
import { formatINR } from "@/lib/format";
import {
  askMolmitraApi,
  SUGGESTED_ASK_QUESTIONS,
} from "@/lib/intelligence-api";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

interface AskMolmitraDrawerProps {
  open: boolean;
  onClose: () => void;
  productId: string;
  productName: string;
  currentPrice: number;
  storeName: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

export function AskMolmitraDrawer({
  open,
  onClose,
  productId,
  productName,
  currentPrice,
  storeName,
}: AskMolmitraDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setError(null);

    const supabase = createClient();
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    const token = session?.access_token;
    if (!token) {
      setError("Please log in to ask Molmitra questions about this product.");
      return;
    }

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);
    try {
      const res = await askMolmitraApi(productId, trimmed, token);
      setMessages((prev) => [...prev, { role: "assistant", text: res.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get an answer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="Ask Molmitra"
      className="fixed bottom-16 right-0 top-14 z-40 flex w-full flex-col border-l bg-[var(--card)] text-[var(--card-foreground)] shadow-2xl md:bottom-0 md:top-0 md:max-w-md"
    >
      {/* Pinned Price Header inside drawer so the price is NEVER hidden */}
      <div className="border-b p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            <h2 className="text-sm font-bold">Ask Molmitra</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask Molmitra"
            className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2 rounded-xl bg-[var(--muted)] px-3 py-2">
          <span className="truncate text-xs font-medium">{productName}</span>
          <span className="shrink-0 text-sm font-bold tabular-nums">
            {formatINR(currentPrice)}{" "}
            <span className="text-[11px] font-normal text-[var(--muted-foreground)]">
              · {storeName}
            </span>
          </span>
        </div>
      </div>

      {/* Chat Messages + Suggested Questions */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <p className="text-xs text-[var(--muted-foreground)]">
          Answers are generated strictly from Molmitra&apos;s stored price history and
          catalogue data.
        </p>

        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_ASK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void sendQuestion(q)}
              disabled={loading}
              className="rounded-full border bg-[var(--background)] px-3 py-1 text-xs font-medium hover:bg-[var(--muted)] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-2.5 pt-2">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={
                msg.role === "user"
                  ? "ml-8 rounded-2xl bg-[var(--primary)] px-3.5 py-2.5 text-xs text-[var(--primary-foreground)]"
                  : "mr-6 rounded-2xl bg-[var(--muted)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--foreground)]"
              }
            >
              {msg.text}
            </div>
          ))}

          {loading ? (
            <div className="mr-6 flex items-center gap-2 rounded-2xl bg-[var(--muted)] px-3.5 py-2.5 text-xs text-[var(--muted-foreground)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Checking stored price data...</span>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--price-rise-border)] bg-[var(--price-rise-bg)] p-3 text-xs text-[var(--price-rise)]"
            >
              {error}
            </div>
          ) : null}
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(input);
        }}
        className="flex gap-2 border-t p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about price, MRP, or alternatives..."
          aria-label="Ask Molmitra a question"
          className="h-10 flex-1 rounded-xl border bg-[var(--background)] px-3 text-sm"
        />
        <Button type="submit" size="icon" disabled={loading || !input.trim()} aria-label="Send">
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </aside>
  );
}
