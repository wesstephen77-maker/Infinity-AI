import Image from "next/image";
import Link from "next/link";

// app/page.tsx — Infinity AI flagship landing page

export default function Page() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-200">
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 backdrop-blur border-b border-neutral-800/60 bg-neutral-950/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-center">
          <nav className="flex items-center gap-8 text-sm text-neutral-300">
            <a href="#vehicles" className="hover:text-white">
              Products
            </a>
            <a href="#faq" className="hover:text-white">
              FAQ
            </a>
          </nav>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-neutral-900">
        <div className="absolute inset-0 pointer-events-none z-[-1] bg-[radial-gradient(60rem_40rem_at_top_right,rgba(59,130,246,0.12),transparent_60%)]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 sm:py-28 relative">
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center">
            <div className="mb-6">
              <Image
                src="/infinity-ai-logo.png"
                alt="Infinity AI"
                width={1000}
                height={700}
                className="h-96 w-auto object-contain mx-auto"
                priority
              />
            </div>

            <p className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-800 bg-neutral-900/50 px-3 py-1 text-xs text-neutral-400">
              The Next-Generation AI Company
            </p>

            <h1 className="mt-6 text-4xl sm:text-5xl md:text-6xl font-semibold leading-tight tracking-tight text-white">
              Infinity AI — Turning Intelligence Into Income
            </h1>

            <p className="mt-4 text-xl text-neutral-300">
              Work Less. Earn More. Live Infinite.
            </p>

            {/* MAIN INTRO FOR CASHFLOW + WORKFORCE */}
            <p className="mt-6 text-lg text-neutral-300">
              Infinity AI is the next-generation AI company built to power
              real-world results. It houses two flagship engines—with many more
              to come.
              <br />
              <br />
              <span className="text-white font-medium">
                Infinity AI Cashflow
              </span>{" "}
              gives you a complete, hands-on system for building real revenue
              streams with AI in as little as 10 days. We don&apos;t teach
              theory—we walk you step-by-step through creating offers, assets,
              payments, and automation that generate income fast.
              <br />
              <br />
              <span className="text-white font-medium">
                Infinity AI Workforce
              </span>{" "}
              is your business partner—not just an assistant. It makes
              human-like phone calls, sends emails, books appointments,
              follows up, manages schedules, organizes your pipeline, and works
              for you 24/7. It keeps your business moving while you focus on
              building the future. This is perfect for sales professionals,
              small business owners, and can be scaled for corporations.
            </p>

            <div className="mt-8 flex items-center justify-center">
              <a
                href="#vehicles"
                className="rounded-xl bg-white text-neutral-900 font-medium px-5 py-3 text-sm hover:bg-neutral-200"
              >
                Explore Products
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* VEHICLES (Cashflow + Workforce) */}
      <section id="vehicles" className="py-20 border-b border-neutral-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Two engines. One brand.
            </h2>
            <p className="mt-3 text-neutral-400">
              Infinity AI is the hub. Cashflow and Workforce are the vehicles
              that move you from ideas to income.
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-2 gap-6">
            {/* Cashflow Card */}
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6 hover:border-neutral-700 transition">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-rose-500" />
                <h3 className="text-xl font-medium text-white">
                  Infinity AI Cashflow
                </h3>
              </div>
              <p className="mt-3 text-neutral-300">
                Your workhorse for revenue. A 10-day execution system that turns
                AI into real offers, payments, and appointments—not just
                prompts.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-neutral-400">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  <span>10-Day Cashflow Challenge</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  <span>VIP Accelerator for bigger, faster pushes</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  <span>Tools, templates, and playbooks to ship offers</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  <span>Stripe + PayPal wired into your flows</span>
                </li>
              </ul>

              {/* Price boxes */}
              <div className="mt-6 flex flex-wrap gap-3 text-xs text-neutral-100">
                <div className="flex flex-col items-center rounded-xl border border-amber-500/60 bg-neutral-900/80 px-4 py-2">
                  <span className="font-medium">10-Day Challenge</span>
                  <span className="text-amber-300 text-sm">$99.99</span>
                </div>
                <div className="flex flex-col items-center rounded-xl border border-amber-500/60 bg-neutral-900/80 px-4 py-2">
                  <span className="font-medium">VIP Accelerator</span>
                  <span className="text-amber-300 text-sm">$199.99</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/cashflow"
                  className="rounded-xl bg-white text-neutral-900 font-medium px-4 py-2 text-sm hover:bg-neutral-200"
                >
                  Go to Cashflow
                </Link>
              </div>
            </div>

            {/* Workforce Card — Coming Soon */}
            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6 hover:border-neutral-700 transition">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500" />
                <h3 className="text-xl font-medium text-white">
                  Infinity AI Workforce
                </h3>
              </div>
              <p className="mt-3 text-neutral-300">
                Your luxury-class AI partner. Makes and takes calls, writes and
                triages email, books and reschedules, and posts notes to your
                CRM—24/7 and human-like.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-neutral-400">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Human-like voice calls and confirmations
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Inbox AI for replies, follow-ups, and triage
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Calendar + CRM integration and notes
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                  Pipeline insights and next best actions
                </li>
              </ul>

              <div className="mt-6 flex flex-col gap-1 text-sm">
                <span className="inline-flex items-center rounded-full border border-cyan-500/40 bg-neutral-900/60 px-3 py-1 text-xs text-cyan-200">
                  Coming soon • Stay tuned
                </span>
                <span className="text-xs text-neutral-400">
                  Workforce is built to eventually handle more of your
                  day-to-day execution so you can spend more time on strategy,
                  offers, and growth.
                </span>
              </div>

              <div className="mt-4">
                <a
                  href="/workforce"
                  className="text-xs text-neutral-400 hover:text-neutral-200"
                >
                  Learn more about Workforce →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 border-b border-neutral-900">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white text-center">
            FAQ
          </h2>
          <div className="mt-10 space-y-6 text-sm text-neutral-300">
            <div>
              <h3 className="font-medium text-white">
                Do I need to be technical to use this?
              </h3>
              <p className="mt-1 text-neutral-400">
                No. Cashflow walks you through what to click and when. Workforce
                is designed to be set up with you so it feels like a natural
                extension of how you already work.
              </p>
            </div>
            <div>
              <h3 className="font-medium text-white">
                What happens after the 10-Day Challenge?
              </h3>
              <p className="mt-1 text-neutral-400">
                You&apos;ll have a live offer, working payment links, and basic
                follow-ups. From there, you can decide if and when to add the
                VIP Accelerator and, later, Workforce.
              </p>
            </div>
            <div>
              <h3 className="font-medium text-white">
                Can Workforce run Cashflow for me?
              </h3>
              <p className="mt-1 text-neutral-400">
                That&apos;s the long-term play. Workforce is built to
                eventually handle more of the day-to-day execution so you can
                spend more time on strategy, offers, and growth.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 border-b border-neutral-900 bg-neutral-900/40">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Ready to start Infinity AI Cashflow?
          </h2>
          <p className="mt-3 text-sm text-neutral-300">
            Start the 10-Day Cashflow Challenge and let Infinity AI handle more
            of the work while you focus on the wins.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/cashflow"
              className="rounded-xl bg-white text-neutral-900 font-medium px-5 py-3 text-sm hover:bg-neutral-200"
            >
              Start the Challenge
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-neutral-900 py-6 text-xs text-neutral-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3">
          <div>© {new Date().getFullYear()} Infinity AI. All rights reserved.</div>
          <div className="flex flex-wrap items-center gap-4">
            <span>Infinity AI Cashflow</span>
            <span>Infinity AI Workforce (coming soon)</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

{/* Social Link Button to Cashflow */}
<div className="mt-8 text-center">
  <a
    href="/cashflow"
    className="inline-flex items-center justify-center rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 transition"
  >
    Go to Cashflow
  </a>
</div>


{/* Social Link Button to Workforce */}
<div className="mt-4 text-center">
  <a
    href="/workforce"
    className="inline-flex items-center justify-center rounded-full border border-neutral-700 px-6 py-2.5 text-sm font-semibold text-neutral-200 hover:bg-neutral-900 transition"
  >
    Go to Workforce (Info Page)
  </a>
</div>

