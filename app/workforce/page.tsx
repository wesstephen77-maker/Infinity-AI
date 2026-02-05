"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";

export default function WorkforcePage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<null | "success" | "error">(null);
  const [message, setMessage] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus(null);
    setMessage("");
    setIsSubmitting(true);

    const trimmed = email.trim();

    if (!trimmed) {
      setStatus("error");
      setMessage("Please enter a valid email address.");
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmed,
          name: "",
          source: "workforce-waitlist",
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        const apiError =
          data?.error || `Request failed with status ${res.status}`;
        throw new Error(apiError);
      }

      setStatus("success");
      setMessage(
        "You’re on the Infinity AI Workforce waitlist. We’ll be in touch soon."
      );
      setEmail("");
    } catch (err: any) {
      console.error("Error submitting workforce lead:", err);
      setStatus("error");
      setMessage(
        err?.message ||
          "Something went wrong submitting your info. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-200">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {/* Back link */}
        <p className="text-xs text-neutral-500 mb-4">
          <Link href="/" className="hover:text-neutral-300">
            ← Back to Infinity AI
          </Link>
        </p>

        {/* Hero */}
        <section>
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900/60 px-3 py-1 text-[11px] text-neutral-400 mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            Infinity AI Workforce • Coming soon
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-white">
            Infinity AI Workforce
          </h1>

          <p className="mt-3 text-sm sm:text-base text-neutral-300 max-w-3xl">
            Infinity AI Workforce is your AI business partner—not just an
            assistant. It makes human-like phone calls, sends emails, books
            appointments, follows up, manages schedules, organizes your
            pipeline, and works for you 24/7. It keeps your business moving
            while you focus on building the future. This is perfect for sales
            professionals, small business owners, and can be scaled for
            corporations.
          </p>
        </section>

        {/* STATUS BAR (new, but only appears after submit) */}
        {status && (
          <div
            className={
              status === "success"
                ? "mt-6 rounded-lg border border-emerald-500/60 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
                : "mt-6 rounded-lg border border-rose-500/60 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            }
          >
            {message}
          </div>
        )}

        {/* Early access card */}
        <section className="mt-8">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-medium text-white">
                Get notified when Workforce launches
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-neutral-400 max-w-md">
                Join the early access list and be first in line when Infinity AI
                Workforce is ready to plug into your business.
              </p>
            </div>
            <form
              className="mt-3 sm:mt-0 flex w-full sm:w-auto flex-col sm:flex-row gap-2"
              onSubmit={handleSubmit}
            >
              {/* we send source in JSON, hidden field is optional but harmless */}
              <input
                type="hidden"
                name="source"
                value="workforce-waitlist"
              />
              <input
                type="email"
                name="email"
                required
                placeholder="you@example.com"
                className="w-full sm:w-64 rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-white text-neutral-900 text-sm font-medium px-4 py-2 hover:bg-neutral-200 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Submitting..." : "Join waitlist"}
              </button>
            </form>
          </div>
        </section>

        {/* What it does / Who it's for */}
        <section className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5 sm:p-6">
            <h2 className="text-lg font-medium text-white">
              What Infinity AI Workforce does
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-neutral-300">
              Workforce quietly runs the front and middle of your operations so
              you don&apos;t have to. It handles repetitive, time-consuming
              work with a calm, human-like presence.
            </p>
            <ul className="mt-4 space-y-2 text-xs sm:text-sm text-neutral-400">
              <li>• Makes and receives human-like phone calls for your business</li>
              <li>• Sends on-brand email replies and polite follow-ups</li>
              <li>• Confirms, books, and reschedules appointments</li>
              <li>• Sends reminders and status updates to your customers</li>
              <li>• Logs notes and outcomes so nothing falls through the cracks</li>
              <li>• Highlights stuck deals and overdue follow-ups in your pipeline</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5 sm:p-6">
            <h2 className="text-lg font-medium text-white">
              Who Workforce is built for
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-neutral-300">
              Workforce is designed to support the people responsible for
              revenue, relationships, and results.
            </p>
            <ul className="mt-4 space-y-2 text-xs sm:text-sm text-neutral-400">
              <li>• Sales professionals and closers who need more at-bats</li>
              <li>• Small business owners who can&apos;t hire full-time staff yet</li>
              <li>• Service businesses that live on calls, bookings, and follow-ups</li>
              <li>• Teams that want consistent outreach without burning out people</li>
              <li>• Larger organizations that want AI handling routine touchpoints at scale</li>
            </ul>
          </div>
        </section>

        {/* Day-to-day examples */}
        <section className="mt-10">
          <h2 className="text-lg sm:text-xl font-medium text-white">
            How Workforce shows up in your day-to-day
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-neutral-400 max-w-3xl">
            Think of Workforce as the reliable team member who never forgets,
            never sleeps, and never gets tired of doing the basics that keep
            your business healthy.
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-3 text-xs sm:text-sm">
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5">
              <h3 className="text-sm font-medium text-white">
                Calls &amp; conversations
              </h3>
              <p className="mt-2 text-neutral-400">
                It calls leads, confirms appointments, delivers reminders, and
                handles simple FAQs in a natural, human-like voice.
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5">
              <h3 className="text-sm font-medium text-white">
                Inbox &amp; follow-up
              </h3>
              <p className="mt-2 text-neutral-400">
                It sends on-brand replies, polite nudges, and status updates so
                your pipeline keeps moving without you chasing every thread.
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5">
              <h3 className="text-sm font-medium text-white">
                Scheduling &amp; operations
              </h3>
              <p className="mt-2 text-neutral-400">
                It books, confirms, and reschedules appointments, adds notes,
                and keeps your calendar and systems in sync.
              </p>
            </div>
          </div>
        </section>

        {/* Closing note */}
        <section className="mt-10 border-t border-neutral-900 pt-6">
          <p className="text-xs sm:text-sm text-neutral-400 max-w-3xl">
            Infinity AI Workforce is currently in development. Joining the
            list here ensures you&apos;re among the first to know when it&apos;s
            ready to plug into your business and start working alongside
            Infinity AI Cashflow.
          </p>
        </section>
      </div>
    </main>
  );
}

{/* Social Link Button: Back to Cashflow */}
<div className="mt-10 text-center">
  <a
    href="/cashflow"
    className="inline-flex items-center justify-center rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 transition"
  >
    Go to Cashflow
  </a>
</div>

