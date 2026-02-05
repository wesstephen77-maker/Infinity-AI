import Link from "next/link";

const challengeFiles = [
  { label: "Day 1 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_1_Enhanced_OnePage.pdf" },
  { label: "Day 2 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_2_Enhanced_OnePage.pdf" },
  { label: "Day 3 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_3_Enhanced_OnePage.pdf" },
  { label: "Day 4 – Build Offer Page & Checkout", href: "/Cashflow%20Challenge%20Days%201-10/Day4.pdf" },
  { label: "Day 5 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_5_Enhanced_OnePage.pdf" },
  { label: "Day 6 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_6_Enhanced_OnePage.pdf" },
  { label: "Day 7 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_7_Enhanced_OnePage.pdf" },
  { label: "Day 8 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_8_Enhanced_OnePage.pdf" },
  { label: "Day 9 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_9_Enhanced_OnePage.pdf" },
  { label: "Day 10 – Cashflow Challenge", href: "/Cashflow%20Challenge%20Days%201-10/Day_10_Enhanced_OnePage.pdf" },
];

const challengeAddons = [
  { label: "Stripe Setup Add-On", href: "/Cashflow%20Challenge%20Days%201-10/Stripe-Addon.pdf" },
  { label: "PayPal Setup Add-On", href: "/Cashflow%20Challenge%20Days%201-10/PayPal-Addon.pdf" },
];

const vipFiles = [
  { label: "VIP Day 1", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_1.pdf" },
  { label: "VIP Day 2", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_2.pdf" },
  { label: "VIP Day 3", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_3.pdf" },
  { label: "VIP Day 4 – Build Offer Page & Checkout", href: "/Infinity%20Ai%20Vip%20Days%201-10/Day4.pdf" },
  { label: "VIP Day 5", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_5.pdf" },
  { label: "VIP Day 6", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_6.pdf" },
  { label: "VIP Day 7", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_7.pdf" },
  { label: "VIP Day 8", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_8.pdf" },
  { label: "VIP Day 9", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_9.pdf" },
  { label: "VIP Day 10", href: "/Infinity%20Ai%20Vip%20Days%201-10/VIP_Day_10.pdf" },
];

const vipAddons = [
  { label: "Stripe Setup Add-On", href: "/Infinity%20Ai%20Vip%20Days%201-10/Stripe-Addon.pdf" },
  { label: "PayPal Setup Add-On", href: "/Infinity%20Ai%20Vip%20Days%201-10/PayPal-Addon.pdf" },
];

export default function CashflowDownloadsPage() {
  return (
    <main className="min-h-screen bg-[#05060A] text-slate-100">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16 lg:py-20">
        <header className="text-center space-y-3">
          <p className="text-xs sm:text-sm font-semibold tracking-[0.25em] text-sky-400 uppercase">
            Infinity AI · Cashflow Downloads
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Your 10-Day Cashflow & VIP Accelerator Downloads
          </h1>
          <p className="mx-auto max-w-2xl text-xs sm:text-sm text-slate-300">
            Below are your Infinity AI 10-Day Cashflow Challenge and VIP Accelerator files.
            You can download any file at any time.
          </p>
        </header>

        {/* Challenge Section */}
        <section className="mt-10 border-t border-slate-800 pt-8">
          <h2 className="text-xl sm:text-2xl font-semibold">
            Infinity AI 10-Day Cashflow Challenge
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-300">
            These are your main Day 1–10 challenge files and setup guides.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {challengeFiles.map((file) => (
              <Link
                key={file.href}
                href={file.href}
                className="group rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs sm:text-sm flex items-center justify-between hover:border-sky-500 hover:bg-slate-900 transition"
              >
                <span className="text-slate-100 group-hover:text-sky-100">
                  {file.label}
                </span>
                <span className="text-[10px] sm:text-xs text-sky-400 group-hover:text-sky-300">
                  Download
                </span>
              </Link>
            ))}
          </div>

          <h3 className="mt-8 text-sm sm:text-base font-semibold text-sky-300">
            Challenge Add-On Downloads
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Stripe and PayPal setup guides to plug in your payment systems.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {challengeAddons.map((file) => (
              <Link
                key={file.href}
                href={file.href}
                className="group rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs sm:text-sm flex items-center justify-between hover:border-emerald-500 hover:bg-slate-900 transition"
              >
                <span className="text-slate-100 group-hover:text-emerald-100">
                  {file.label}
                </span>
                <span className="text-[10px] sm:text-xs text-emerald-400 group-hover:text-emerald-300">
                  Download
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* VIP Section */}
        <section className="mt-12 border-t border-slate-800 pt-8">
          <h2 className="text-xl sm:text-2xl font-semibold text-amber-300">
            Infinity AI VIP Accelerator
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-300">
            Your VIP Day 1–10 materials and setup add-ons.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {vipFiles.map((file) => (
              <Link
                key={file.href}
                href={file.href}
                className="group rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-xs sm:text-sm flex items-center justify-between hover:border-amber-500 hover:bg-black transition"
              >
                <span className="text-slate-100 group-hover:text-amber-100">
                  {file.label}
                </span>
                <span className="text-[10px] sm:text-xs text-amber-400 group-hover:text-amber-300">
                  Download
                </span>
              </Link>
            ))}
          </div>

          <h3 className="mt-8 text-sm sm:text-base font-semibold text-amber-300">
            VIP Add-On Downloads
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Stripe and PayPal setup add-ons for your VIP systems.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {vipAddons.map((file) => (
              <Link
                key={file.href}
                href={file.href}
                className="group rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-xs sm:text-sm flex items-center justify-between hover:border-amber-500 hover:bg-black transition"
              >
                <span className="text-slate-100 group-hover:text-amber-100">
                  {file.label}
                </span>
                <span className="text-[10px] sm:text-xs text-amber-400 group-hover:text-amber-300">
                  Download
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
