"use client";

import { useEffect, useState } from "react";

type Settings = {
  enabled: boolean;

  appointmentSmsEnabled: boolean;
  appointmentCallEnabled: boolean;
  appointmentEmailEnabled: boolean;
  appointmentOffsetsMinutes: number[];

  businessStartHour: number;
  businessEndHour: number;
  timezone: string;

  noShowEnabled: boolean;
  noShowAfterMinutes: number;
  noShowSmsFirst: boolean;
  noShowCallIfNoResponse: boolean;
  noShowMaxAttempts: number;
};

type SimulationStep = {
  atISO: string;
  kind: "sms" | "email" | "callout";
  to: string;
  subject?: string;
  body?: string;
  instructions?: string;
};

type SimResult =
  | {
      ok: true;
      mode: "test";
      enabled: boolean;
      appointment: { title?: string; startISO: string; endISO: string; name?: string | null; phone?: string | null; email?: string | null };
      steps: SimulationStep[];
      notes: string[];
      context?: "office" | "business";
    }
  | { ok: false; error: string };

function Toggle({
  label,
  desc,
  value,
  onChange,
}: {
  label: string;
  desc?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div>
        <div className="text-sm font-semibold text-slate-900">{label}</div>
        {desc ? <div className="mt-1 text-xs text-slate-500">{desc}</div> : null}
      </div>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={
          "relative h-7 w-12 rounded-full border transition " +
          (value ? "border-blue-600 bg-blue-600" : "border-slate-200 bg-slate-100")
        }
        aria-pressed={value}
      >
        <span
          className={
            "absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition " +
            (value ? "left-5" : "left-0.5")
          }
        />
      </button>
    </div>
  );
}

function labelHour(h: number) {
  const hour = ((h % 24) + 24) % 24;
  const ampm = hour >= 12 ? "PM" : "AM";
  const hh = hour % 12 === 0 ? 12 : hour % 12;
  return `${hh}:00 ${ampm}`;
}

function formatWhen(iso: string, timeZone: string) {
  try {
    const d = new Date(iso);
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return fmt.format(d);
  } catch {
    return iso;
  }
}

const OFFSET_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: "15 minutes before", minutes: 15 },
  { label: "30 minutes before", minutes: 30 },
  { label: "1 hour before", minutes: 60 },
  { label: "2 hours before", minutes: 120 },
  { label: "4 hours before", minutes: 240 },
  { label: "24 hours before", minutes: 1440 },
];

const NOSHOW_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: "15 minutes after start", minutes: 15 },
  { label: "30 minutes after start", minutes: 30 },
  { label: "1 hour after start", minutes: 60 },
];

export default function AutomationsClient({ context }: { context: "office" | "business" }) {

  const [settings, setSettings] = useState<Settings | null>(null);
  const [offsetToAdd, setOffsetToAdd] = useState<string>("");
  const [liveArmed, setLiveArmed] = useState<boolean>(false);

  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SimResult | any | null>(null);

  async function loadSettings() {
    setLoadingSettings(true);
    try {
      const res = await fetch("/api/workforce/automations/settings", { method: "GET" });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setSettings(null);
        setResult({ ok: false, error: String(json?.error || `Failed to load settings (${res.status})`) });
        return;
      }
      setSettings(json.settings as Settings);
    } catch (e: any) {
      setSettings(null);
      setResult({ ok: false, error: String(e?.message || e) });
    } finally {
      setLoadingSettings(false);
    }
  }

  async function saveSettings(next: Settings) {
    setSaving(true);
    try {
      const res = await fetch("/api/workforce/automations/settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setResult({ ok: false, error: String(json?.error || `Save failed (${res.status})`) });
        return;
      }
      setSettings(json.settings as Settings);
      setResult({ ok: true, mode: "test", enabled: !!next.enabled, appointment: { title: "", startISO: "", endISO: "" }, steps: [], notes: ["Settings saved."] });
    } catch (e: any) {
      setResult({ ok: false, error: String(e?.message || e) });
    } finally {
      setSaving(false);
    }
  }

  async function runSimulatedTest() {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch("/api/workforce/automations/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          context,
          testMode: true,
          live: false,
          days: 7,
          max: 25,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setResult({ ok: false, error: String(json?.error || `Test failed (${res.status})`) });
        return;
      }
      setResult(json as SimResult);
    } catch (e: any) {
      setResult({ ok: false, error: String(e?.message || e) });
    } finally {
      setRunning(false);
    }
  }

  async function runLive() {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch("/api/workforce/automations/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          context,
          testMode: false,
          live: true,
          days: 7,
          max: 25,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setResult({ ok: false, error: String(json?.error || `Live run failed (${res.status})`) });
        return;
      }
      setResult(json);
    } catch (e: any) {
      setResult({ ok: false, error: String(e?.message || e) });
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loadingSettings) {
    return (
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-5xl px-6 py-10">
          <div className="text-xs font-semibold tracking-wide text-slate-500">Infinity AI Workforce</div>
          <div className="mt-2 h-8 w-72 animate-pulse rounded-lg bg-slate-100" />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
            <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
            <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
            <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
          </div>
        </div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-4xl px-6 py-10">
          <div className="text-xs font-semibold tracking-wide text-slate-500">Infinity AI Workforce</div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Automation Control Center</h1>
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Couldn’t load automation settings. Make sure you’re logged in.
          </div>
        </div>
      </div>
    );
  }

  const tz = settings.timezone || "America/Phoenix";

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-semibold tracking-wide text-slate-500">Infinity AI Workforce</div>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              Automation <span className="text-blue-600">Control Center</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Configure once. Click <span className="font-semibold">Test</span> to preview exactly what will happen. Then go Live.
            </p>
          </div>
        </div>

        <div className="mt-6">
          <Toggle
            label="Automations Enabled"
            desc="Master switch. When OFF, Live mode will never send anything."
            value={settings.enabled}
            onChange={(v) => setSettings({ ...settings, enabled: v })}
          />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-lg font-bold text-slate-900">Appointment Reminders</div>
            <div className="mt-1 text-sm text-slate-600">Choose channels and timing.</div>

            <div className="mt-4 grid gap-3">
              <Toggle label="SMS Reminders" desc="Text reminders to the contact." value={settings.appointmentSmsEnabled} onChange={(v) => setSettings({ ...settings, appointmentSmsEnabled: v })} />
              <Toggle label="Email Reminders" desc="Email reminders with details." value={settings.appointmentEmailEnabled} onChange={(v) => setSettings({ ...settings, appointmentEmailEnabled: v })} />
              <Toggle label="AI Callout Reminders" desc="AI calls to confirm or reschedule." value={settings.appointmentCallEnabled} onChange={(v) => setSettings({ ...settings, appointmentCallEnabled: v })} />
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-semibold text-slate-900">Reminder Timing</div>
              <div className="mt-1 text-xs text-slate-500">Choose how far in advance reminders go out.</div>

              <div className="mt-3 flex flex-wrap gap-2">
                {(settings.appointmentOffsetsMinutes || []).length ? (
                  settings.appointmentOffsetsMinutes.map((m) => {
                    const label = OFFSET_PRESETS.find((o) => o.minutes === m)?.label || `${m} minutes before`;
                    return (
                      <span key={m} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800">
                        {label}
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              appointmentOffsetsMinutes: (settings.appointmentOffsetsMinutes || []).filter((x) => x !== m),
                            })
                          }
                          className="rounded-full px-2 py-0.5 text-xs font-bold text-slate-500 hover:bg-slate-100"
                          aria-label="Remove offset"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })
                ) : (
                  <span className="text-sm text-slate-600">No offsets set.</span>
                )}
              </div>

              <div className="mt-3 flex flex-col gap-2 md:flex-row md:items-end">
                <div className="flex-1">
                  <div className="text-xs font-semibold text-slate-600">Add reminder offset</div>
                  <select
                    value={offsetToAdd}
                    onChange={(e) => {
                      const val = String(e.target.value || "");
                      setOffsetToAdd(val);
                      const n = Number(val);
                      if (!Number.isFinite(n)) return;
                      const next = Array.from(new Set([...(settings.appointmentOffsetsMinutes || []), n])).sort((a, b) => a - b);
                      setSettings({ ...settings, appointmentOffsetsMinutes: next });
                      // Reset so the same option can be selected again later
                      setOffsetToAdd("");
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    <option value="">Select a reminder time…</option>
                    {OFFSET_PRESETS.map((o) => (
                      <option key={o.minutes} value={o.minutes}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-lg font-bold text-slate-900">Business Hours Guardrail</div>
            <div className="mt-1 text-sm text-slate-600">Prevents reminders from running outside your business hours.</div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold text-slate-600">Start time</div>
                  <select
                    value={String(settings.businessStartHour)}
                    onChange={(e) => setSettings({ ...settings, businessStartHour: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    {Array.from({ length: 24 }).map((_, h) => (
                      <option key={h} value={h}>
                        {labelHour(h)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-600">End time</div>
                  <select
                    value={String(settings.businessEndHour)}
                    onChange={(e) => setSettings({ ...settings, businessEndHour: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    {Array.from({ length: 24 }).map((_, h) => (
                      <option key={h} value={h}>
                        {labelHour(h)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <div className="text-xs font-semibold text-slate-600">Timezone</div>
                  <input
                    value={settings.timezone}
                    onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
                    placeholder="America/Phoenix"
                  />
                  <div className="mt-1 text-xs text-slate-500">Example: America/Phoenix</div>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-sm font-semibold text-slate-900">No-Show Automation</div>
              <div className="mt-1 text-xs text-slate-500">Follow-up sequence after a missed appointment.</div>

              <div className="mt-3 grid gap-3">
                <Toggle
                  label="Enable No-Show Automation"
                  desc="When enabled, Test shows the no-show follow-up timeline."
                  value={settings.noShowEnabled}
                  onChange={(v) => setSettings({ ...settings, noShowEnabled: v })}
                />

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold text-slate-600">Run no-show follow-up</div>
                  <select
                    value={String(settings.noShowAfterMinutes)}
                    onChange={(e) => setSettings({ ...settings, noShowAfterMinutes: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200"
                  >
                    {NOSHOW_PRESETS.map((n) => (
                      <option key={n.minutes} value={n.minutes}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                </div>

                <Toggle
                  label="SMS first"
                  desc="Send a quick text first for fastest reschedule."
                  value={settings.noShowSmsFirst}
                  onChange={(v) => setSettings({ ...settings, noShowSmsFirst: v })}
                />

                <Toggle
                  label="AI call if no response"
                  desc="AI calls after the no-show text."
                  value={settings.noShowCallIfNoResponse}
                  onChange={(v) => setSettings({ ...settings, noShowCallIfNoResponse: v })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900">Save & Run</div>
              <div className="mt-1 text-xs text-slate-500">
                Test mode is a safe preview (no external sends, no logs). Live mode runs against your real calendar.
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveSettings(settings)}
                disabled={saving}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>

              <button
                type="button"
                onClick={runSimulatedTest}
                disabled={running}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                {running ? "Testing..." : "Test"}
              </button>

              <Toggle
                label="Live Mode"
                desc="When ON, Run Now will send real messages/callouts. Turn OFF to stay safe while testing."
                value={liveArmed}
                onChange={(v) => setLiveArmed(v)}
              />

            </div>
          </div>

          <div className="mt-4">
            {!result ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                Click <span className="font-semibold">Test</span> to preview exactly what will happen.
              </div>
            ) : (result as any).ok && (result as any).mode === "test" ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-semibold text-slate-900">Test Timeline (Preview)</div>
                <div className="mt-2 text-xs text-slate-600">{(result as any).notes?.join(" ")}</div>

                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-500">Simulated Appointment</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">{(result as any).appointment?.title || "Appointment"}</div>
                  <div className="mt-1 text-xs text-slate-600">
                    Name: {(result as any).appointment?.name || "Jane Smith"} • Phone: {(result as any).appointment?.phone || "—"} • Email: {(result as any).appointment?.email || "—"}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Start: {formatWhen((result as any).appointment?.startISO, tz)} ({tz})
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {((result as any).steps || []).length ? (
                    ((result as any).steps as SimulationStep[]).map((s, idx) => (
                      <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-slate-900">
                            {s.kind === "sms" ? "SMS" : s.kind === "email" ? "Email" : "AI Callout"}
                          </div>
                          <div className="text-xs text-slate-500">{formatWhen(s.atISO, tz)}</div>
                        </div>
                        <div className="mt-1 text-xs text-slate-600">To: {s.to || "—"}</div>
                        {s.subject ? <div className="mt-2 text-xs font-semibold text-slate-700">Subject: {s.subject}</div> : null}
                        {s.body ? <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{s.body}</pre> : null}
                        {s.instructions ? <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{s.instructions}</pre> : null}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                      Nothing is toggled on. Enable SMS/Email/Callout and test again.
                    </div>
                  )}
                </div>
              </div>
            ) : (result as any).ok === false ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{(result as any).error}</div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                Live run complete.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
