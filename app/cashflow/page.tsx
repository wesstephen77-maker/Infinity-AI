import Link from "next/link";

const days = [
  {
    day: "Day 1",
    title: "Clarify Your Cashflow Goal",
    text: "Pick one clear, realistic income target and define who you want to serve with your AI-powered offer.",
  },
  {
    day: "Day 2",
    title: "Pick Your AI Offer",
    text: "Choose from our plug-and-play offer types so you’re not guessing what to sell.",
  },
  {
    day: "Day 3",
    title: "Build Your Simple Funnel",
    text: "Set up a basic interest → lead → buyer flow using our templates.",
  },
  {
    day: "Day 4",
    title: "Create AI-Powered Messaging",
    text: "Use Infinity AI to generate headlines, hooks, and explanations that speak directly to your audience.",
  },
  {
    day: "Day 5",
    title: "Design Your Offer Page",
    text: "Use our layout and copy prompts to get a clean, high-converting page live fast.",
  },
  {
    day: "Day 6",
    title: "Turn On AI Follow-Up",
    text: "Set up AI-written emails and DMs so leads are followed up with automatically.",
  },
  {
    day: "Day 7",
    title: "Traffic: Turn Attention Into Clicks",
    text: "Use our social media prompts and post ideas to start driving the right people to your page.",
  },
  {
    day: "Day 8",
    title: "Tighten Your Offer & Pricing",
    text: "Refine the promise, bonuses, and pricing based on early responses and data.",
  },
  {
    day: "Day 9",
    title: "Automate More of the Workflow",
    text: "Layer on additional automation for leads, bookings, and delivery using Infinity AI tools.",
  },
  {
    day: "Day 10",
    title: "Review, Optimize, and Scale",
    text: "Look at what’s working, make simple tweaks, and create your plan to keep growing after the challenge.",
  },
];

export default function CashflowPage() {
  return (
    <main className="min-h-screen bg-[#05060A] text-slate-100">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16 lg:py-20">
        {/* Hero */}
        <section className="space-y-6 text-center">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.25em] text-sky-400 uppercase">
            Infinity AI · Cashflow
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight">
            Build your first AI-powered income stream{" "}
            <span className="text-sky-400">in 10 days.</span>
          </h1>
          <p className="mx-auto max-w-2xl text-sm sm:text-lg text-slate-300">
            The Infinity AI 10-Day Cashflow Challenge walks you step-by-step from
            “I don&apos;t know where to start” to launching a simple, real offer
            powered by AI — with Stripe ready to collect 24/7.
          </p>
        </section>

        {/* Pricing / Tiers */}
        <section className="mt-10">
          <h2 className="text-center text-xl sm:text-2xl font-semibold">
            Choose how you want to build with Infinity AI
          </h2>
          <p className="mt-3 text-center text-sm sm:text-base text-slate-300">
            Start with the 10-Day Cashflow Challenge, or go deeper with the VIP Accelerator
            for more advanced systems, templates, and automation.
          </p>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {/* 10-Day Cashflow */}
            <div className="rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900/70 to-black/70 p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
                  10-Day Challenge
                </p>
                <h3 className="mt-2 text-lg sm:text-xl font-semibold">
                  Infinity AI 10-Day Cashflow
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  Step-by-step challenge to launch your first AI-powered income stream in 10 days.
                  Built for beginners, creators, and business owners.
                </p>
                <ul className="mt-3 space-y-1 text-xs sm:text-sm text-slate-300">
                  <li>• Clear daily actions for 10 days</li>
                  <li>• Simple funnel structure and templates</li>
                  <li>• AI prompts for messaging and follow-up</li>
                  <li>• Foundation for 24/7 cashflow</li>
                </ul>
              </div>
              <div className="mt-5 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
                  <p className="text-sm text-slate-300">
                    One-time payment. Instant access.
                  </p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/api/checkout/stripe?product=cashflow"
                    className="flex-1 inline-flex items-center justify-center rounded-full bg-sky-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-sky-500/30 hover:bg-sky-400 transition"
                  >
                    Enroll with Stripe
                  </Link>
                </div>
              </div>
            </div>

            {/* VIP Accelerator */}
            <div className="rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900/90 to-black p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-amber-400 uppercase">
                  VIP Accelerator
                </p>
                <h3 className="mt-2 text-lg sm:text-xl font-semibold">
                  Infinity AI VIP Accelerator
                </h3>
                <p className="mt-2 text-sm text-slate-300">
                  Advanced tools, templates, and automation systems for those who want to move faster,
                  earn more, and build a deeper AI-powered business foundation.
                </p>
                <ul className="mt-3 space-y-1 text-xs sm:text-sm text-slate-300">
                  <li>• Advanced offer-building frameworks</li>
                  <li>• Premium funnel & messaging templates</li>
                  <li>• Deeper automation workflows</li>
                  <li>• Higher cashflow and scaling potential</li>
                </ul>
              </div>
              <div className="mt-5 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
                  <p className="text-sm text-slate-300">
                    One-time VIP experience. Limited spots.
                  </p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/api/checkout/stripe?product=vip"
                    className="flex-1 inline-flex items-center justify-center rounded-full bg-amber-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-black shadow-lg shadow-amber-500/30 hover:bg-amber-400 transition"
                  >
                    Join VIP with Stripe
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* What you get */}
        <section className="mt-12 border-t border-slate-800 pt-10">
          <h2 className="text-xl sm:text-2xl font-semibold">
            What you&apos;ll build inside the 10-Day Cashflow Challenge
          </h2>
          <p className="mt-3 max-w-2xl text-xs sm:text-sm sm:text-base text-slate-300">
            This isn&apos;t theory. By the end of Day 10, you&apos;ll have a
            real offer, a simple funnel, and AI doing the heavy lifting for your
            messaging and follow-up — so you can focus on decisions, not typing.
          </p>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {days.map((d) => (
              <div
                key={d.day}
                className="rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900/60 to-black/60 p-4 sm:p-5"
              >
                <p className="text-[10px] sm:text-xs font-semibold tracking-[0.2em] text-sky-400 uppercase">
                  {d.day}
                </p>
                <h3 className="mt-2 text-sm sm:text-base font-semibold text-slate-50">
                  {d.title}
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-300">
                  {d.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Why Infinity AI */}
        <section className="mt-12 border-t border-slate-800 pt-10">
          <h2 className="text-xl sm:text-2xl font-semibold">
            Why Infinity AI?
          </h2>
          <p className="mt-3 max-w-3xl text-xs sm:text-base text-slate-300">
            Infinity AI was built to help real people turn AI into real income — not just cool demos.
            We focus on simple systems you can actually run: clean offers, clear messaging, and automation
            that quietly works in the background while you live your life.
          </p>
          <ul className="mt-4 grid gap-3 text-xs sm:text-sm text-slate-300 sm:grid-cols-2">
            <li>• Designed for 24/7 cashflow, not just one-time launches.</li>
            <li>• Built around tools you already have: socials, email, and Stripe.</li>
            <li>• Step-by-step, no-fluff structure so you always know what to do next.</li>
            <li>• Ready for Infinity AI Workforce when you&apos;re ready to automate even more.</li>
          </ul>
        </section>

        {/* Final CTA */}
        <section className="mt-12 border-t border-slate-800 pt-10 text-center">
          <h2 className="text-2xl font-semibold">
            Ready to build with Infinity AI?
          </h2>
          <p className="mt-3 max-w-2xl mx-auto text-sm sm:text-base text-slate-300">
            Start with the 10-Day Cashflow Challenge or jump into the VIP Accelerator.
            Either way, you&apos;ll be building something real — with AI doing the heavy lifting.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/api/checkout/stripe?product=cashflow"
              className="inline-flex items-center justify-center rounded-full bg-sky-500 px-8 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/30 hover:bg-sky-400 transition"
            >
              Start the 10-Day Challenge
            </Link>
            <Link
              href="/api/checkout/stripe?product=vip"
              className="inline-flex items-center justify-center rounded-full border border-amber-500 px-8 py-3 text-sm font-semibold text-amber-300 hover:border-amber-400 hover:text-amber-200 transition"
            >
              Join the VIP Accelerator
            </Link>
          </div>
        </section>

        {/* Stripe Test Button */}
        <section className="mt-16 border-t border-slate-800 pt-10 text-center">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-100">
            Run a $1 Stripe Test
          </h2>
          <p className="mt-3 max-w-xl mx-auto text-xs sm:text-sm text-slate-300">
            This verifies your checkout, redirect, webhook, database entry, downloads, and email delivery.
          </p>

          <div className="mt-6 flex justify-center">
            <Link
              href="/api/checkout/stripe?product=StripeTestPrice"
              className="inline-flex items-center justify-center rounded-full bg-green-500 px-8 py-3 text-sm font-semibold text-black shadow-lg shadow-green-500/30 hover:bg-green-400 transition"
            >
              Run $1 Stripe Test Checkout
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
