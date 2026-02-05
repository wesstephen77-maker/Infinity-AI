"use client";

import { useState, FormEvent } from "react";
import { signIn } from "next-auth/react";

export default function LoginClient() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      const res = await signIn("email", {
        email,
        // IMPORTANT: do not hardcode here long-term; but fine for now
        callbackUrl: "/workforce/dashboard",
        redirect: false, // stay here; magic link will redirect after click
      });

      if (res?.error) {
        setError("Could not send magic link. Double-check your email and try again.");
      } else {
        setMessage("Magic link sent. Check your inbox and open the link on this device.");
      }
    } catch (err) {
      console.error(err);
      setError("Something went wrong sending the magic link.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950/80 p-8 shadow-xl">
        <div className="mb-6 text-center">
          <p className="text-[10px] uppercase tracking-[0.3em] text-cyan-400/80 mb-2">
            Infinity AI Workforce
          </p>
          <h1 className="text-2xl font-semibold">Sign in with a magic link</h1>
          <p className="mt-2 text-xs text-zinc-400">
            Enter your email and we’ll send you a one-time sign-in link for your Workforce dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Email address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-zinc-700 bg-black px-3 py-2 text-sm outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-100">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !email.includes("@")}
            className="w-full rounded-xl bg-cyan-500 text-black text-sm font-medium py-2.5 mt-2 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting ? "Sending link..." : "Send magic link"}
          </button>
        </form>

        <p className="mt-4 text-[11px] text-zinc-500 text-center">
          For beta: make sure you open the link in the same browser you used to request it.
        </p>
      </div>
    </main>
  );
}
