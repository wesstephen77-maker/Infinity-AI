import GlassPanel from "@/components/ui/GlassPanel";
import RecentSignups from "./RecentSignups";

export default function DemoDashboard() {
  return (
    <main className="ia-bg-grid ia-noise min-h-screen text-neutral-200 p-6 space-y-6">
      <h1 className="ia-gradient-text text-3xl font-bold">Infinity AI — Demo</h1>
      <GlassPanel className="p-6">
        <h2 className="text-lg font-semibold mb-2">Pipeline Snapshot (Demo)</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <GlassPanel className="p-4">
            <div className="text-sm text-neutral-400">Leads (7d)</div>
            <div className="text-2xl font-semibold">128</div>
          </GlassPanel>
          <GlassPanel className="p-4">
            <div className="text-sm text-neutral-400">Booked Calls</div>
            <div className="text-2xl font-semibold">46</div>
          </GlassPanel>
          <GlassPanel className="p-4">
            <div className="text-sm text-neutral-400">Close Rate</div>
            <div className="text-2xl font-semibold">24%</div>
          </GlassPanel>
        </div>
        <p className="mt-4 text-sm text-neutral-400">
          This is a read-only demo. Sign in or request access for your live data.
        </p>
        <div className="mt-4 flex gap-3">
          <a className="ia-btn ia-btn-primary" href="/">Back to Home</a>
          <a className="ia-btn" href="/auth">Sign In / Request Access</a>
        </div>
      </GlassPanel>

      <RecentSignups />
    </main>
  );
}
