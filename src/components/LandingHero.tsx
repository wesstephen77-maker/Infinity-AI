import GlassPanel from "@/components/ui/GlassPanel";
import SubscribeForm from "@/components/SubscribeForm";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";

export default function LandingHero() {
  const features = [
    {
      title: "AI Chat Assistant",
      desc:
        "Conversational partner that listens, learns, and acts — handles inquiries, scheduling, and lead follow-ups automatically.",
    },
    {
      title: "AI Phone Calls",
      desc:
        "Human-like calls that qualify leads, book appointments, and follow up — 24/7, in your brand’s tone.",
    },
    {
      title: "Email Generation",
      desc:
        "On-brand, personalized emails and replies drafted instantly — synced with your CRM for total consistency.",
    },
    {
      title: "Lead Management",
      desc:
        "Capture, score, and route every lead with precision — zero drop-off across the funnel.",
    },
    {
      title: "Scheduling & Follow-ups",
      desc:
        "Automated scheduling, reminders, and nudges that keep deals moving without manual effort.",
    },
    {
      title: "Actionable Insights",
      desc:
        "Data-driven analytics and recommendations showing what’s working — and what to do next.",
    },
  ];

  return (
    <div className="ia-bg-grid ia-noise text-neutral-200">
      <main className="relative z-10 mx-auto max-w-6xl px-6 py-32 text-center">
        {/* Slogan (chrome look you liked) */}
        <div className="relative inline-block mb-5 z-20">
          <h1 className="ia-chrome-text text-5xl md:text-7xl font-extrabold leading-[1.08] tracking-tight">
            Empowering the Workforce with Infinite Possibilities
          </h1>
        </div>

        {/* Sub-headline (the refined copy you approved) */}
        <p className="mx-auto max-w-4xl text-lg md:text-xl text-neutral-300 font-light leading-relaxed mb-12">
          <span className="text-neutral-100 font-medium">Infinity&nbsp;AI</span> is the next-generation business
          partner — an AI assistant that listens, learns, and acts. From capturing leads to closing deals, it makes
          calls, sends and receives emails, manages your pipeline, and coaches you to become the best salesperson in
          your industry. It doesn’t just automate work — it redefines how business thinks, connects, and grows.
        </p>

        {/* Signup Panel (unchanged) */}
        <div className="flex justify-center mb-16">
          <GlassPanel className="p-6 md:p-7 w-full md:w-auto max-w-2xl">
            <div className="flex flex-col md:flex-row items-center gap-4">
              <SubscribeForm className="w-full md:w-96" />
            </div>
          </GlassPanel>
        </div>

        {/* Text-only feature grid (no icons, no images) */}
        <section id="features" className="grid gap-6 md:grid-cols-3 text-left">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#111827] to-[#0c111d] p-6"
            >
              <h3 className="text-xl font-semibold text-neutral-100 mb-2">{f.title}</h3>
              <p className="text-sm text-neutral-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </section>

        {/* CTA row */}
        <div className="flex justify-center gap-4 mt-16">
          <PrimaryButton href="/dashboard">View Dashboard</PrimaryButton>
          <SecondaryButton href="#features">Learn More</SecondaryButton>
        </div>
      </main>
    </div>
  );
}
