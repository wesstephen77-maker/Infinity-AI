"use client";
import React from "react";
import { useToast } from "@/components/toast/ToastProvider";

type Props = {
  action?: string;
  placeholder?: string;
  buttonText?: string;
  className?: string;
  debounceMs?: number;
  mode?: "redirect" | "xhr";
};

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SubscribeForm({
  action = "/api/subscribe",
  placeholder = "you@example.com",
  buttonText = "Notify me",
  className = "",
  debounceMs = 1500,
  mode = "redirect",
}: Props) {
  const [submitting, setSubmitting] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const lastSubmitRef = React.useRef(0);
  const formRef = React.useRef<HTMLFormElement | null>(null);
  const push = useToast();

  const onSubmitRedirect = (e: React.FormEvent<HTMLFormElement>) => {
    const now = Date.now();
    if (now - lastSubmitRef.current < debounceMs) { e.preventDefault(); return; }
    lastSubmitRef.current = now;

    // Ensure the spinner paints before navigation:
    e.preventDefault();
    setSubmitting(true);
    // allow React to flush, then submit the form natively
    setTimeout(() => {
      formRef.current?.submit();
    }, 50);
  };

  const onSubmitXHR = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastSubmitRef.current < debounceMs) return;
    lastSubmitRef.current = now;

    if (!emailRe.test(email)) {
      push("Please enter a valid email.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch(action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        push(data.already ? "You're already on the list." : "You're on the list! 🎉");
        setEmail("");
      } else {
        push(data?.error ? `Error: ${data.error}` : "Something went wrong.");
      }
    } catch {
      push("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      ref={formRef}
      method={mode === "redirect" ? "POST" : undefined}
      action={mode === "redirect" ? action : undefined}
      onSubmit={mode === "redirect" ? onSubmitRedirect : onSubmitXHR}
      className={`flex w-full max-w-md items-center gap-2 ${className}`}
    >
      <input
        type="email"
        name="email"
        required
        placeholder={placeholder}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:ring-2 focus:ring-black/10"
        autoComplete="email"
        aria-label="Email address"
      />
      <button
        type="submit"
        disabled={submitting}
        aria-disabled={submitting}
        className={`inline-flex items-center justify-center rounded-lg border border-neutral-800 px-4 py-2 font-medium transition
          ${submitting ? "opacity-70 cursor-not-allowed" : "hover:bg-neutral-900 hover:text-white"}`}
      >
        {submitting ? (
          <span className="inline-flex items-center gap-2">
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity="0.25" />
              <path d="M21 12a9 9 0 0 1-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Processing…
          </span>
        ) : (
          buttonText
        )}
      </button>
    </form>
  );
}
