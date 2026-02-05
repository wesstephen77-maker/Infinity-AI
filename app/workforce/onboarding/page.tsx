"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Step = 0 | 1 | 2 | 3 | 4;

type FormState = {
  email: string;
  businessName: string;
  industry: string;
  companyPhone: string;
  companyEmail: string;
  hoursOfOperation: string;
  callsPerDay: string;
  leadDestination: string;
  aiVoice: string;
  aiPersonality: string;
  about: string;
};

const initialFormState: FormState = {
  email: "",
  businessName: "",
  industry: "",
  companyPhone: "",
  companyEmail: "",
  hoursOfOperation: "",
  callsPerDay: "",
  leadDestination: "email",
  aiVoice: "Warm Female",
  aiPersonality: "Friendly and conversational, but professional.",
  about: "",
};

const steps = [
  {
    title: "Welcome",
    subtitle: "Let’s start by grabbing your best contact email.",
  },
  {
    title: "Your Business",
    subtitle: "Tell Infinity AI Workforce who it’s working for.",
  },
  {
    title: "Operations",
    subtitle: "When you’re open and how many calls you expect.",
  },
  {
    title: "AI Voice & Personality",
    subtitle: "Choose how your AI should sound and behave.",
  },
  {
    title: "Review & Launch",
    subtitle: "Confirm everything and save your onboarding profile.",
  },
];

export default function WorkforceOnboardingPage() {
  const [step, setStep] = useState<Step>(0);
  const [form, setForm] = useState<FormState>(initialFormState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const router = useRouter();

  const goNext = () => {
    setError(null);
    setSuccess(null);
    setStep((prev) => (prev < 4 ? ((prev + 1) as Step) : prev));
  };

  const goBack = () => {
    setError(null);
    setSuccess(null);
    setStep((prev) => (prev > 0 ? ((prev - 1) as Step) : prev));
  };

  const updateField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/workforce/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to save profile.");
      }

      setSuccess(
        "Your Infinity AI Workforce profile is saved. You’re ready for beta access."
      );

      // 🔁 After successful onboarding, go straight to the Workforce dashboard
      router.push("/workforce/dashboard");
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong while saving.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStepContent = () => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-2">
                Best contact email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="Medical, HVAC, Home Services, Real Estate, Marketing, Fitness, etc."
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
              />
              <p className="mt-2 text-xs text-slate-400">
                This is where Workforce will route leads and confirmations by
                default.
              </p>
            </div>
          </div>
        );
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-2">
                Business name
              </label>
              <input
                type="text"
                value={form.businessName}
                onChange={(e) => updateField("businessName", e.target.value)}
                placeholder="Infinity AI Cashflow, UGO Rentals, etc."
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
              />
            </div>

            <div>
              
<div>
  <label className="block text-sm font-medium text-slate-200 mb-2">
    Industry
  </label>
  <select
    value={form.industry}
    onChange={(e) => updateField("industry", e.target.value)}
    className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
  >
    <option value="">Select industry…</option>
    <option value="Software">Software</option>
    <option value="HVAC">HVAC</option>
    <option value="Plumbing">Plumbing</option>
    <option value="Electrical">Electrical</option>
    <option value="Roofing">Roofing</option>
    <option value="Auto Repair">Auto Repair</option>
    <option value="Real Estate">Real Estate</option>
    <option value="Home Services">Home Services</option>
    <option value="Retail / Ecommerce">Retail / Ecommerce</option>
    <option value="Coaching / Consulting">Coaching / Consulting</option>
    <option value="Marketing">Marketing</option>
    <option value="Medical / Healthcare">Medical / Healthcare</option>
    <option value="Dental">Dental</option>
    <option value="Chiropractic">Chiropractic</option>
    <option value="Barber / Salon">Barber / Salon</option>
    <option value="Tanning Salon">Tanning Salon</option>
    <option value="Fitness / Gym">Fitness / Gym</option>
    <option value="Racing / Motorsports">Racing / Motorsports</option>
    <option value="Other">Other</option>
  </select>
</div>

            </div>

            {/* About your business */}
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-2">
                About your business
              </label>
              <textarea
                value={form.about}
                onChange={(e) => updateField("about", e.target.value)}
                placeholder="Tell Infinity AI what your business does, who you serve, and what customers usually need help with. You can copy/paste from your website or write a quick overview."
                rows={5}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
              />
              <p className="mt-2 text-xs text-slate-400">
                Workforce will use this to talk like it actually works inside
                your business.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Company phone (for calls)
                </label>
                <input
                  type="tel"
                  value={form.companyPhone}
                  onChange={(e) => updateField("companyPhone", e.target.value)}
                  placeholder="(555) 123-4567"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Company email (public-facing)
                </label>
                <input
                  type="email"
                  value={form.companyEmail}
                  onChange={(e) => updateField("companyEmail", e.target.value)}
                  placeholder="support@yourbrand.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-2">
                Hours of operation
              </label>
              <textarea
                value={form.hoursOfOperation}
                onChange={(e) =>
                  updateField("hoursOfOperation", e.target.value)
                }
                placeholder="Mon–Fri 9am–6pm, Sat 10am–2pm, closed Sundays."
                rows={3}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Expected calls per day
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.callsPerDay}
                  onChange={(e) => updateField("callsPerDay", e.target.value)}
                  placeholder="10"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">
                  Where should Workforce send new leads?
                </label>
                <select
                  value={form.leadDestination}
                  onChange={(e) =>
                    updateField("leadDestination", e.target.value)
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
                >
                  <option value="email">Email inbox</option>
                  <option value="sms">SMS / phone</option>
                  <option value="crm">CRM (future integration)</option>
                </select>
              </div>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-200 mb-2">
                AI voice preset
              </label>
              <select
                value={form.aiVoice}
                onChange={(e) => updateField("aiVoice", e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
              >
                <option value="Warm Female">
                  Warm Female (friendly, calm)
                </option>
                <option value="Confident Male">
                  Confident Male (direct, professional)
                </option>
                <option value="High-Energy">
                  High-Energy (sales-focused)
                </option>
                <option value="Calm and Reassuring">
                  Calm and Reassuring (service-focused)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-200 mb-2">
                AI personality & tone
              </label>
              <textarea
                value={form.aiPersonality}
                onChange={(e) =>
                  updateField("aiPersonality", e.target.value)
                }
                placeholder="Example: Warm, helpful, never pushy, uses plain language, always confirms contact details."
                rows={4}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400"
              />
            </div>
          </div>
        );
      case 4:
        return (
          <div className="space-y-6 text-sm text-slate-200">
            <h3 className="text-lg font-semibold text-slate-50">
              Quick summary before we launch Workforce for you:
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 space-y-2">
                <h4 className="text-sm font-semibold text-slate-100">
                  Account
                </h4>
                <p>
                  <span className="text-slate-400">Email:</span>{" "}
                  {form.email || "Not set"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 space-y-2">
                <h4 className="text-sm font-semibold text-slate-100">
                  Business
                </h4>
                <p>
                  <span className="text-slate-400">Name:</span>{" "}
                  {form.businessName || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">Industry:</span>{" "}
                  {form.industry || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">Phone:</span>{" "}
                  {form.companyPhone || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">Company email:</span>{" "}
                  {form.companyEmail || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">About:</span>{" "}
                  {form.about || "Not set"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 space-y-2">
                <h4 className="text-sm font-semibold text-slate-100">
                  Operations
                </h4>
                <p>
                  <span className="text-slate-400">Hours:</span>{" "}
                  {form.hoursOfOperation || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">Calls/day:</span>{" "}
                  {form.callsPerDay || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">Lead destination:</span>{" "}
                  {form.leadDestination || "Not set"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 space-y-2">
                <h4 className="text-sm font-semibold text-slate-100">
                  AI Behavior
                </h4>
                <p>
                  <span className="text-slate-400">Voice:</span>{" "}
                  {form.aiVoice || "Not set"}
                </p>
                <p>
                  <span className="text-slate-400">Personality:</span>{" "}
                  {form.aiPersonality || "Not set"}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              When you save, we’ll lock this in as your default Infinity AI
              Workforce profile.
              <br />
              You’ll be able to update these settings later from your dashboard.
            </p>
          </div>
        );
      default:
        return null;
    }
  };

  const canGoNext = () => {
    if (step === 0) {
      return form.email.trim().length > 3 && form.email.includes("@");
    }
    return true;
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl">
        <div className="mb-8 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-400/80 mb-3">
            Infinity AI Workforce
          </p>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
            Welcome to Infinity AI Workforce
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-400 max-w-2xl mx-auto">
            Set up your AI receptionist in a few quick steps. We’ll remember your
            business, routing preferences, and AI personality so you’re ready
            for beta calls and leads.
          </p>
        </div>

        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              {steps.map((s, index) => {
                const active = index === step;
                const completed = index < step;
                return (
                  <div key={s.title} className="flex items-center">
                    <div
                      className={[
                        "h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold border",
                        active
                          ? "bg-cyan-500/20 text-cyan-300 border-cyan-400"
                          : completed
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-400"
                          : "bg-slate-900 text-slate-400 border-slate-700",
                      ].join(" ")}
                    >
                      {index + 1}
                    </div>
                    {index < steps.length - 1 && (
                      <div className="mx-1 h-px w-6 bg-slate-700" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs font-medium text-slate-300">
              Step {step + 1} of {steps.length}
            </p>
            <p className="text-xs text-slate-500">{steps[step].title}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 backdrop-blur-md shadow-xl shadow-cyan-500/10 p-6 md:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-50">
              {steps[step].title}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {steps[step].subtitle}
            </p>
          </div>

          <div className="space-y-6">
            {renderStepContent()}

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                {error}
              </div>
            )}

            {success && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                {success}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-800 mt-4">
              <button
                type="button"
                onClick={goBack}
                disabled={step === 0 || isSubmitting}
                className="text-sm text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Back
              </button>

              <div className="flex items-center gap-2">
                {step < 4 && (
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={!canGoNext() || isSubmitting}
                    className="inline-flex items-center rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-medium text-slate-950 shadow-lg shadow-cyan-500/30 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Next step →
                  </button>
                )}

                {step === 4 && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="inline-flex items-center rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-medium text-slate-950 shadow-lg shadow-emerald-500/30 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    {isSubmitting
                      ? "Saving..."
                      : "Save & Activate Workforce"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 text-[11px] text-center text-slate-500">
          Beta note: These settings will plug into your Infinity AI Workforce
          calls, leads, and (soon) appointments.
        </p>
      </div>
    </main>
  );
}
