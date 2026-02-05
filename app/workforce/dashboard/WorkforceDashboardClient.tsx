"use client";

import { SecondTierAnalyticsPreview } from "@/components/workforce/SecondTierAnalyticsPreview";
import { useEffect, useMemo, useState } from "react";

type WorkforceProfile = any | null;

type Lead = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  createdAt: string | Date;
  message: string | null;
};

// 🔹 Voice presets for the dropdown
const AI_VOICE_PRESETS = [
  "Female – friendly and warm",
  "Male – friendly and warm",
  "Female – high energy",
  "Male – high energy",
  "Female – calm and professional",
  "Male – calm and professional",
];

// 🔹 Personality presets for the dropdown
const AI_PERSONALITY_PRESETS = [
  "Professional, concise, and respectful — like a polished corporate receptionist.",
  "Friendly, upbeat, and conversational — like a high-energy front desk host.",
  "calm, supportive, and reassuring — ideal for service and support calls.",
  "Confident, results-driven, and persuasive — like a top sales closer.",
  "Laid-back, casual, and approachable — perfect for creative or lifestyle brands.",
];

function formatDate(value: Date | string) {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";

  const months = [
    "Jan","Feb","Mar","Apr","May","Jun",
    "Jul","Aug","Sep","Oct","Nov","Dec"
  ];

  const month = months[d.getMonth()];
  const day = d.getDate();
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;

  return `${month} ${day}, ${year} ${hours}:${minutes} ${ampm}`;
}

function digitsOnly(raw: string): string {
  return String(raw || "").replace(/\D/g, "");
}

function formatUSPhone(raw?: string | null): string {
  const d = digitsOnly(raw || "");
  if (d.length == 0) return "";
  if (d.length <= 3) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0,3)}) ${d.slice(3)}`;
  return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6,10)}`;
}

interface Props {
  profile: WorkforceProfile;
  leads: Lead[];
  navTarget?: "office" | "business" | null;
}

export default function WorkforceDashboardClient({ profile, leads, navTarget }: Props) {
  // Profile state
  const [profileState, setProfileState] = useState<WorkforceProfile>(profile);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isTogglingAI, setIsTogglingAI] = useState(false); // toggle in-flight state

  const [editBizName, setEditBizName] = useState(profileState?.businessName ?? "");
  const [editIndustry, setEditIndustry] = useState(profileState?.industry ?? "");
  const [editPhone, setEditPhone] = useState(digitsOnly(profileState?.phone ?? ""));
  const [editCompanyEmail, setEditCompanyEmail] = useState(profileState?.companyEmail ?? "");
  const [editHours, setEditHours] = useState(profileState?.hoursOfOperation ?? "");
  const [editCallsPerDay, setEditCallsPerDay] = useState(
    profileState?.callsPerDay?.toString() ?? ""
  );
  const [editLeadDestination, setEditLeadDestination] = useState(
    profileState?.leadDestination ?? ""
  );
  const [editAiVoice, setEditAiVoice] = useState(profileState?.aiVoice ?? "");
  const [editAiPersonality, setEditAiPersonality] = useState(
    profileState?.aiPersonality ?? ""
  );
  const [editAbout, setEditAbout] = useState(profileState?.about ?? ""); // About field state

  // Leads state
  const [leadSearch, setLeadSearch] = useState<string>("");

  const [rows, setRows] = useState<Lead[]>(leads);

  const shownRows = useMemo(() => {
    const q = (leadSearch || "").trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((lead) => {
      const hay = [
        lead?.name,
        lead?.email,
        lead?.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, leadSearch]);
  const [viewLead, setViewLead] = useState<Lead | null>(null);

  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhoneLead, setEditPhoneLead] = useState("");
  const [editSource, setEditSource] = useState("");
  const [editCreatedAt, setEditCreatedAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

    // Daily report email state
  const [reportEmails, setReportEmails] = useState(
    profileState?.companyEmail ?? ""
  );
  const [sendingReport, setSendingReport] = useState(false);
  const [reportStatus, setReportStatus] = useState<string | null>(null);

  // 🔎 Tier preview modals
  const [showTier2Preview, setShowTier2Preview] = useState(false); // AI Office
  const [showTier3Preview, setShowTier3Preview] = useState(false); // AI Business

  // ---------- CALL USAGE CALCULATIONS ----------
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0–11

  const callsThisMonth = rows.filter((lead) => {
    const d =
      typeof lead.createdAt === "string"
        ? new Date(lead.createdAt)
        : lead.createdAt;
    if (Number.isNaN(d.getTime())) return false;
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  }).length;

  const callsPerDayPlan =
    typeof profileState?.callsPerDay === "number"
      ? profileState.callsPerDay
      : Number.isNaN(Number(profileState?.callsPerDay))
      ? undefined
      : Number(profileState?.callsPerDay);

  const approxMonthlyLimit =
    callsPerDayPlan && callsPerDayPlan > 0
      ? callsPerDayPlan * 30
      : undefined;

  const hardThreshold =
    typeof approxMonthlyLimit === "number"
      ? approxMonthlyLimit + 40
      : undefined;

  let usageStatus: string | null = null;
  let usageSeverity: "normal" | "warning" | "danger" = "normal";

  if (typeof approxMonthlyLimit === "number") {
    if (typeof hardThreshold === "number" && callsThisMonth > hardThreshold) {
      usageStatus =
        "Over hard limit. According to policy, this may trigger an automatic upgrade next billing cycle.";
      usageSeverity = "danger";
    } else if (callsThisMonth > approxMonthlyLimit) {
      usageStatus =
        "You’re over your configured call level for this month. Consider moving to the next tier.";
      usageSeverity = "warning";
    } else if (callsThisMonth > approxMonthlyLimit * 0.8) {
      usageStatus =
        "You’re approaching your configured call level (80%+ of this month’s allowance).";
      usageSeverity = "warning";
    } else {
      usageStatus = "You’re within your configured call range for this month.";
      usageSeverity = "normal";
    }
  } else {
    usageStatus =
      "No call level configured yet. Set calls/day so Infinity AI can track and warn on usage.";
    usageSeverity = "warning";
  }

  // Simple last-7-days breakdown
  const last7DaysMap: Record<string, number> = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10); // YYYY-MM-DD
    last7DaysMap[key] = 0;
  }

  rows.forEach((lead) => {
    const d =
      typeof lead.createdAt === "string"
        ? new Date(lead.createdAt)
        : lead.createdAt;
    if (Number.isNaN(d.getTime())) return;
    const key = d.toISOString().slice(0, 10);
    if (key in last7DaysMap) {
      last7DaysMap[key] += 1;
    }
  });

  const last7DaysEntries = Object.entries(last7DaysMap).sort(([a], [b]) =>
    a < b ? -1 : 1
  ); // oldest → newest

  // ---------- OPEN MODALS ----------
  function openViewNotes(lead: Lead) {
    setViewLead(lead);
  }

  function openEditLead(lead: Lead) {
    setEditingLead(lead);
    setEditName(lead.name ?? "");
    setEditEmail(lead.email ?? "");
    setEditPhoneLead(lead.phone ?? "");
    setEditSource(lead.source ?? "");
    setEditCreatedAt(
      typeof lead.createdAt === "string"
        ? lead.createdAt
        : lead.createdAt.toISOString()
    );
    setError(null);
  }

  // ---------- SAVE EDIT LEAD ----------
  async function handleSaveEditLead() {
    if (!editingLead) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/workforce/leads/${editingLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim() || null,
          email: editEmail.trim() || null,
          phone: editPhoneLead.trim() || null,
          source: editSource.trim() || null,
          createdAt: editCreatedAt
            ? new Date(editCreatedAt).toISOString()
            : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to update lead.");
      }

      const updated: Lead = await res.json();

      setRows((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setEditingLead(null);
    } catch (err: any) {
      console.error("Edit lead error:", err);
      setError(err?.message || "Failed to update lead.");
    } finally {
      setSaving(false);
    }
  }

  // ---------- DELETE LEAD ----------
  async function handleDeleteLead(id: string) {
    if (!confirm("Delete this lead permanently?")) return;

    try {
      const res = await fetch(`/api/workforce/leads/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        throw new Error("Failed to delete lead.");
      }

      setRows((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      alert("Error deleting lead.");
    }
  }

  // ---------- DAILY REPORT SEND ----------
  async function handleSendDailyReport() {
    setReportStatus(null);

    const primary = profileState?.companyEmail?.trim();

    if (!primary) {
      setReportStatus("Add a business email in your profile first.");
      return;
    }

    setSendingReport(true);

    try {
      const res = await fetch("/api/workforce/daily-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipients: [primary] }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to send daily report.");
      }

      setReportStatus(
        "Daily summary queued. Your recipients should receive it shortly."
      );
      // Auto-clear after a few seconds so it doesn't stick forever
      setTimeout(() => {
        setReportStatus(null);
      }, 6000);
    } catch (err: any) {
      console.error("Daily report error:", err);
      setReportStatus(
        err?.message || "Error sending daily report. Check logs."
      );
    } finally {
      setSendingReport(false);
    }
  }

  // ---------- PROFILE EDITOR ----------


  function openProfileEditor() {
    setProfileError(null);
    setEditBizName(profileState?.businessName ?? "");
    setEditIndustry(profileState?.industry ?? "");
    setEditPhone(digitsOnly(profileState?.phone ?? ""));
    setEditCompanyEmail(profileState?.companyEmail ?? "");
    setEditHours(profileState?.hoursOfOperation ?? "");
    setEditCallsPerDay(profileState?.callsPerDay?.toString() ?? "");
    setEditLeadDestination(profileState?.leadDestination ?? "");
    setEditAiVoice(profileState?.aiVoice ?? "");
    setEditAiPersonality(profileState?.aiPersonality ?? "");
    setEditAbout(profileState?.about ?? "");
    setProfileEditing(true);
  }

  async function handleSaveProfile() {
    setProfileSaving(true);
    setProfileError(null);

    try {
      const callsPerDayNumber =
        editCallsPerDay.trim() === ""
          ? undefined
          : Number.isNaN(Number(editCallsPerDay))
          ? undefined
          : Number(editCallsPerDay);

      const body: any = {
        businessName: editBizName.trim(),
        industry: editIndustry.trim(),
        phone: editPhone.trim(),
        companyEmail: editCompanyEmail.trim(),
        hoursOfOperation: editHours.trim(),
        leadDestination: editLeadDestination.trim(),
        aiVoice: editAiVoice.trim(),
        aiPersonality: editAiPersonality.trim(),
        about: editAbout.trim(),
      };

      if (typeof callsPerDayNumber !== "undefined") {
        body.callsPerDay = callsPerDayNumber;
      }

      const res = await fetch("/api/workforce/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to update profile.");
      }

      const updatedProfile = await res.json();
      setProfileState(updatedProfile);
      setProfileEditing(false);
    } catch (err: any) {
      console.error("Profile update error:", err);
      setProfileError(err?.message || "Failed to update profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  // 🔌 AI ENABLED FLAG (treat undefined as ON by default)
  const aiOn = profileState?.aiEnabled !== false;

  // 🔁 Toggle AI enabled/paused
  async function handleToggleAiEnabled() {
    if (!profileState) return;

    const next = !aiOn;
    setIsTogglingAI(true);

    try {
      const res = await fetch("/api/workforce/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiEnabled: next }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        console.error("Failed to toggle AI:", data);
        alert("Could not update AI status. Check logs.");
        return;
      }

      const updatedProfile = await res.json();
      setProfileState(updatedProfile);
    } catch (err) {
      console.error("Toggle AI error:", err);
      alert("Error while toggling AI. Check console.");
    } finally {
      setIsTogglingAI(false);
    }
  }

  const latestLead = rows[0];

  // ---------- BASIC DASHBOARD METRICS ----------
  const profileCompletionFields = [
    profileState?.businessName,
    profileState?.industry,
    profileState?.phone,
    profileState?.companyEmail,
    profileState?.hoursOfOperation,
    profileState?.callsPerDay,
    profileState?.leadDestination,
    profileState?.aiVoice,
    profileState?.aiPersonality,
    profileState?.about,
  ];

  const filledCount = profileCompletionFields.filter(
    (v) => v !== undefined && v !== null && String(v).trim() !== ""
  ).length;

  const profileCompletion = Math.round(
    (filledCount / profileCompletionFields.length) * 100
  );
  // ---------- ADD LEAD (Tier 1) ----------
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [addLeadName, setAddLeadName] = useState("");
  const [addLeadEmail, setAddLeadEmail] = useState("");
  const [addLeadPhone, setAddLeadPhone] = useState("");
  const [addLeadNotes, setAddLeadNotes] = useState("");
  const [addLeadSaving, setAddLeadSaving] = useState(false);
  const [addLeadError, setAddLeadError] = useState<string | null>(null);

  function openAddLead() {
    setAddLeadError(null);
    setAddLeadName("");
    setAddLeadEmail("");
    setAddLeadPhone("");
    setAddLeadNotes("");
    setShowAddLeadModal(true);
  }

  async function submitAddLead() {
    setAddLeadError(null);

    const name = addLeadName.trim();
    const email = addLeadEmail.trim();
    const phone = addLeadPhone.trim();
    const notes = addLeadNotes.trim();

    if (!email && !phone) {
      setAddLeadError("Please enter at least an email or a phone number.");
      return;
    }

    setAddLeadSaving(true);
    try {
      const res = await fetch("/api/workforce/leads/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || null,
          email: email || null,
          phone: phone || null,
          notes: notes || null,
          source: "manual",
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        setAddLeadError(json?.error || `Failed to add lead (${res.status}).`);
        return;
      }

      // Insert the newly created/updated lead into local state (no reload)
      const newLead = (json?.lead ?? null) as any;
      if (newLead?.id) {
        setRows((prev) => {
          // remove any existing copy (same id), then add to top
          const filtered = prev.filter((l: any) => l?.id !== newLead.id);
          return [newLead, ...filtered];
        });
      }

      setShowAddLeadModal(false);
    } catch (e: any) {
      setAddLeadError(e?.message || "Failed to add lead.");
    } finally {
      setAddLeadSaving(false);
    }
  }



  // ---------- UI ----------
  return (
    <main className="min-h-screen bg-sky-50 text-slate-900 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* HEADER */}
        <header className="px-1">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                Infinity AI Workforce
              </div>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
                <span className="text-sky-500">Assistant</span> Dashboard
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Real-time overview of your AI receptionist, call usage, and
                captured leads.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2 text-xs sm:items-end">
              <button
                onClick={openAddLead}
                className="inline-flex items-center justify-center rounded-full border border-sky-500/50 bg-white px-4 py-2 text-xs font-medium text-sky-700 shadow-sm hover:bg-sky-50"
              >
                + Add Lead
              </button>
              <div className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 border border-slate-200">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
                <span className="font-medium tracking-wide text-slate-900">
                  Beta environment
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {profileState?.businessName ? (
                  <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-700">
                    {profileState.businessName}
                  </div>
                ) : null}

                {navTarget ? (
                  <a
                    href={navTarget === "business" ? "/workforce/dashboard/analytics" : "/workforce/dashboard/office"}
                    className="inline-flex items-center justify-center rounded-full bg-sky-600 px-4 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-sky-700"
                  >
                    {navTarget === "business" ? "Go to Business" : "Go to Office"}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </header>

                

        {/* TOP KPI STRIP */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Leads */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
            <div className="text-[11px] uppercase tracking-[0.16em] text-slate-600">
              Total Workforce Leads
            </div>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="text-3xl font-semibold text-slate-900">
                {rows.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Calls and inquiries captured by your AI agent.
            </p>
          </div>

          {/* Calls this month */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
            <div className="text-[11px] uppercase tracking-[0.16em] text-slate-600">
              Calls This Month
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-slate-900">
                {callsThisMonth}
              </span>
              {typeof approxMonthlyLimit === "number" && (
                <span className="text-sm text-slate-600">
                  / ~{approxMonthlyLimit}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Based on your calls/day configuration.
            </p>
          </div>

          {/* Usage Status */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
            <div className="text-[11px] uppercase tracking-[0.16em] text-slate-600">
              Usage Status
            </div>
            <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              <span
                className={
                  "h-2 w-2 rounded-full " +
                  (usageSeverity === "danger"
                    ? "bg-red-400"
                    : usageSeverity === "warning"
                    ? "bg-amber-300"
                    : "bg-emerald-400")
                }
              />
              <span className="text-[11px] font-medium text-slate-900">
                {usageSeverity === "danger"
                  ? "Over limit"
                  : usageSeverity === "warning"
                  ? "Watch usage"
                  : "On track"}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-600">{usageStatus}</p>
          </div>

          {/* Profile completion */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
            <div className="text-[11px] uppercase tracking-[0.16em] text-slate-600">
              Profile Setup
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-slate-900">
                {Number.isNaN(profileCompletion) ? "0" : profileCompletion}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800">
              <div
                className="h-1.5 rounded-full bg-sky-400"
                style={{
                  width: `${
                    Number.isNaN(profileCompletion)
                      ? 0
                      : Math.min(Math.max(profileCompletion, 0), 100)
                  }%`,
                }}
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-600">
              Fill this out so Workforce sounds like it’s inside your business.
            </p>
          </div>
        </section>

{/* ANALYTICS PREVIEW + DAILY REPORT */}
        <section className="grid gap-4">
          {/* Daily report card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-slate-600">
                  Daily Summary Email
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Send today&apos;s call + lead summary to your inbox or your
                  team.
                </p>
              </div>
            </div>

            <label className="mb-1 block text-xs text-slate-600">
              Recipients (comma separated)
            </label>
            <textarea
              className="min-h-[60px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
              value={reportEmails}
              onChange={(e) => setReportEmails(e.target.value)}
              placeholder="you@business.com, manager@business.com"
            />

            <p className="mt-1 text-[11px] text-slate-600">
              Infinity AI will email a daily recap with call counts, new leads,
              and any hot opportunities that need follow-up.
            </p>

            {reportStatus && (
              <div className="mt-2 text-[11px] text-slate-700">
                {reportStatus}
              </div>
            )}

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleSendDailyReport}
                disabled={sendingReport}
                className="inline-flex items-center rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-black hover:bg-sky-400 disabled:opacity-60"
              >
                {sendingReport ? "Sending…" : "Send today's report"}
              </button>
            </div>
          </div>
        </section>

{/* PROFILE + METRICS ROW */}
        <section className="grid gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,2.8fr)]">
          {/* PROFILE CARD */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Business Profile
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  These details control how your AI agent answers and routes
                  calls.
                </p>
              </div>
              <button
                type="button"
                onClick={openProfileEditor}
                className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-300 hover:bg-slate-100 transition font-medium"
              >
                Update Profile
              </button>
            </div>

            {!profileState && (
              <div className="text-sm text-slate-600">
                No active Workforce profile found.
                <br />
                Go to{" "}
                <span className="font-mono text-slate-700">
                  /workforce/onboarding
                </span>{" "}
                to set up your business.
              </div>
            )}

            {profileState && (
              <div className="space-y-4 text-sm">
                {/* AI STATUS */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-slate-600">
                      Workforce Status
                    </div>
                    <div className="mt-0.5 text-xs text-slate-700">
                      {aiOn
                        ? "AI assistant is LIVE and handling calls/leads."
                        : "AI assistant is PAUSED. Calls route to humans only."}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleAiEnabled}
                    disabled={isTogglingAI}
                    className={
                      "inline-flex items-center rounded-full px-3.5 py-1.5 text-[11px] font-semibold shadow-sm transition " +
                      (aiOn
                        ? "bg-emerald-400 text-black hover:bg-emerald-300"
                        : "bg-slate-700 text-slate-900 hover:bg-slate-600") +
                      (isTogglingAI ? " opacity-60 cursor-not-allowed" : "")
                    }
                  >
                    {isTogglingAI
                      ? "Saving..."
                      : aiOn
                      ? "Turn AI Off"
                      : "Turn AI On"}
                  </button>
                </div>

                {/* Business & Industry */}
                <div>
                  <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                    Business
                  </div>
                  <div className="mt-1 font-medium text-slate-900">
                    {profileState.businessName || "Unnamed business"}
                  </div>
                  <div className="text-xs text-slate-600">
                    {profileState.industry || "Industry not set"}
                  </div>
                </div>

                {/* Contact */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                      Phone
                    </div>
                    <div className="mt-1 text-sm text-slate-900">
                      {(profileState.phone ? formatUSPhone(profileState.phone) : "Not set")}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                      Company Email
                    </div>
                    <div className="mt-1 break-all text-sm text-slate-900">
                      {profileState.companyEmail || "Not set"}
                    </div>
                  </div>
                </div>

                {/* Hours */}
                <div>
                  <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                    Hours of Operation
                  </div>
                  <div className="mt-1 whitespace-pre-line text-sm text-slate-900">
                    {profileState.hoursOfOperation || "Not set"}
                  </div>
                </div>

                {/* Calls/day, destination, voice */}
                <div className="grid grid-cols-3 gap-4 pt-1">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                      Calls / Day
                    </div>
                    <div className="mt-1 text-lg font-semibold text-emerald-300">
                      {profileState.callsPerDay ?? "–"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                      Lead Destination
                    </div>
                    <div className="mt-1 text-sm text-slate-900">
                      {profileState.leadDestination || "Not set"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                      Voice
                    </div>
                    <div className="mt-1 text-sm text-slate-900">
                      {profileState.aiVoice || "Not set"}
                    </div>
                  </div>
                </div>

                {/* Personality */}
                <div>
                  <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                    Personality
                  </div>
                  <div className="mt-1 text-sm text-slate-900">
                    {profileState.aiPersonality || "Not set"}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: METRICS / RECENT ACTIVITY */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
            {/* Total leads card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                Total Workforce Leads (calls)
              </div>
              <div className="mt-2 text-3xl font-semibold text-slate-900">
                {rows.length}
              </div>
              <div className="mt-1 text-[11px] text-slate-600">
                Source: workforce-voice / business-agent
              </div>
            </div>

            {/* Latest source */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                Most Recent Source
              </div>
              <div className="mt-2 text-sm font-medium text-slate-900">
                {latestLead?.source || "No leads yet"}
              </div>
              <div className="mt-1 text-[11px] text-slate-600">
                Latest lead at{" "}
                {latestLead?.createdAt
                  ? formatDate(latestLead.createdAt)
                  : "–"}
              </div>
            </div>

            {/* Profile email */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                Profile Email
              </div>
              <div className="mt-2 text-sm font-medium break-all text-slate-900">
                {profileState?.companyEmail || "Not set"}
              </div>
              <div className="mt-1 text-[11px] text-slate-600">
                Workforce follow-ups are aimed here by default.
              </div>
            </div>

            {/* Call usage */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200">
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
                Call Usage (this month)
              </div>

              <div className="mt-2 flex items-baseline gap-2">
                <div className="text-2xl font-semibold text-slate-900">
                  {callsThisMonth}
                </div>
                {typeof approxMonthlyLimit === "number" && (
                  <span className="text-sm font-normal text-slate-600">
                    / ~{approxMonthlyLimit}
                  </span>
                )}
              </div>

              <div
                className={
                  "mt-1 text-[11px] " +
                  (usageSeverity === "danger"
                    ? "text-red-300"
                    : usageSeverity === "warning"
                    ? "text-amber-200"
                    : "text-slate-600")
                }
              >
                {usageStatus}
              </div>

              <div className="mt-3 border-t border-slate-200 pt-2">
                <div className="mb-1 text-[11px] text-slate-600">
                  Calls in last 7 days
                </div>
                <div className="max-h-20 space-y-0.5 overflow-y-auto pr-1">
                  {last7DaysEntries.map(([date, count]) => (
                    <div
                      key={date}
                      className="flex items-center justify-between text-[11px] text-slate-600"
                    >
                      <span>{date}</span>
                      <span className="font-medium text-slate-900">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>{/* LEADS TABLE */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200 overflow-hidden">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold tracking-tight">Recent Workforce Leads</h2>
              <p className="mt-1 text-xs text-slate-600">
                Every call your AI agent captures shows up here with notes.
              </p>

              <div className="mt-3">
                <div className="flex w-full max-w-xl items-center gap-2">
                  <input
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Search by name, email, phone, source, or notes…"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-600 outline-none focus:border-sky-500/70 focus:ring-2 focus:ring-sky-500/20"
                  />
                  {leadSearch.trim() && (
                    <button
                      type="button"
                      onClick={() => setLeadSearch("")}
                      className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
                      title="Clear search"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700">
              Showing {shownRows.length} of {rows.length}
            </span>
          </div>

          {rows.length === 0 ? (
            <div className="text-sm text-slate-600">
              No Workforce leads yet. Once your AI receptionist starts taking calls, you&apos;ll see them here.
            </div>
          ) : (
            <div className="mt-2 h-96 rounded-xl border border-slate-200 bg-sky-50/60 shadow-inner shadow-slate-200 overflow-hidden flex flex-col">
              {/* Fixed header (no sticky hacks, no bleed) */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm table-fixed">
                  <colgroup>
                    <col className="w-[14%]" />
                    <col className="w-[18%]" />
                    <col className="w-[12%]" />
                    <col className="w-[10%]" />
                    <col className="w-[12%]" />
                    <col className="w-[22%]" />
                    <col className="w-[12%]" />
                  </colgroup>
                  <thead className="bg-white">
                    <tr className="border-b border-slate-200 bg-white text-xs uppercase tracking-[0.16em] text-slate-700">
                      <th className="bg-white py-2 pr-4 text-left">Name</th>
                      <th className="bg-white py-2 px-4 text-left">Email</th>
                      <th className="bg-white py-2 px-4 text-left">Phone</th>
                      <th className="bg-white py-2 px-4 text-left">Source</th>
                      <th className="bg-white py-2 px-4 text-left">Created</th>
                      <th className="bg-white py-2 pl-4 text-left">Notes</th>
                      <th className="bg-white py-2 pl-4 text-left">Actions</th>
                    </tr>
                  </thead>
                </table>
              </div>

              {/* Scroll body */}
              <div className="flex-1 overflow-y-auto overflow-x-auto overscroll-contain">
                <div className="min-w-full p-2">
                  <table className="w-full text-sm table-fixed">
                    <colgroup>
                      <col className="w-[14%]" />
                      <col className="w-[18%]" />
                      <col className="w-[12%]" />
                      <col className="w-[10%]" />
                      <col className="w-[12%]" />
                      <col className="w-[22%]" />
                      <col className="w-[12%]" />
                    </colgroup>

                    <tbody className="divide-y divide-slate-800">
                      {shownRows.map((lead) => (
                        <tr key={lead.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2 pr-4 align-top">
                            <div className="font-medium text-slate-900">
                              {lead.name || "Unknown"}
                            </div>
                          </td>

                          <td className="py-2 px-4 align-top break-all text-slate-900">
                            {lead.email || "—"}
                          </td>

                          <td className="py-2 px-4 align-top text-slate-900">
                            {lead.phone || "—"}
                          </td>

                          <td className="py-2 px-4 align-top text-slate-700">
                            {lead.source || "—"}
                          </td>

                          <td className="py-2 px-4 align-top text-slate-700">
                            {formatDate(lead.createdAt)}
                          </td>

                          <td className="py-2 pl-4 align-top text-slate-700">
                            {lead.message
                              ? lead.message.length > 120
                                ? lead.message.slice(0, 120) + "..."
                                : lead.message
                              : "—"}
                          </td>

                          <td className="py-2 pl-4 align-top">
                            <div className="flex flex-wrap gap-2">
                              {lead.message && (
                                <button
                                  type="button"
                                  onClick={() => openViewNotes(lead)}
                                  className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-300 hover:bg-slate-100 transition"
                                >
                                  View
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => openEditLead(lead)}
                                className="text-xs px-2.5 py-1 rounded-lg border border-sky-300 bg-sky-50 text-slate-900 hover:bg-sky-100 transition font-medium"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteLead(lead.id)}
                                className="text-xs px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-50 text-slate-900 hover:bg-rose-100 transition font-medium"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* VIEW NOTES MODAL */}
      {viewLead && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-white backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl shadow-black/80">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Full Notes for {viewLead.name || "Unknown"}
              </h3>
              <button
                type="button"
                onClick={() => setViewLead(null)}
                className="text-sm text-slate-600 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <div className="mb-2 text-xs text-slate-600">
              Created: {formatDate(viewLead.createdAt)}
            </div>

            <div className="max-h-80 overflow-y-auto text-sm whitespace-pre-wrap text-slate-900">
              {viewLead.message || "No notes available."}
            </div>
          </div>
        </div>
      )}

      {/* EDIT LEAD MODAL */}
      {editingLead && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-white backdrop-blur-sm px-4 py-10">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto overscroll-contain space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl shadow-black/80">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Edit Lead
              </h3>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="text-sm text-slate-600 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <div className="grid gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Name
                </label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Email
                </label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Phone
                  </label>
                  <input
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                    value={editPhoneLead}
                    onChange={(e) => setEditPhoneLead(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Source
                  </label>
                  <input
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Created At
                </label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 outline-none focus:border-sky-400"
                  value={editCreatedAt}
                  onChange={(e) => setEditCreatedAt(e.target.value)}
                />
              </div>
            </div>

            {error && <div className="text-xs text-red-400">{error}</div>}

            <div className="sticky bottom-0 -mx-6 mt-2 px-6 py-3 bg-white border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 hover:border-slate-500 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveEditLead}
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-slate-100 disabled:opacity-60"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {profileEditing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-white backdrop-blur-sm px-4 py-10">
          <div className="w-full max-w-xl max-h-[90vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-black/80 flex flex-col">
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 pt-6 pb-3 border-b border-slate-200 bg-transparent">
              <h3 className="text-lg font-semibold text-slate-900">
                Update Business Profile
              </h3>
              <button
                type="button"
                onClick={() => setProfileEditing(false)}
                className="text-sm text-slate-600 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pb-6">
              <div className="grid gap-3 pt-2">
              {/* Business Name */}
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Business Name
                </label>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  value={editBizName}
                  onChange={(e) => setEditBizName(e.target.value)}
                />
              </div>

              {/* Industry */}
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Industry
                </label>

                <div className="flex flex-col gap-2">                  <select
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500"
                    defaultValue=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setEditIndustry(e.target.value);
                    }}
                  >
                    <option value="">Select industry…</option>

                    {/* Healthcare / Appointment-based */}
                    <option value="Medical / Healthcare">Medical / Healthcare</option>
                    <option value="Dental">Dental</option>
                    <option value="Chiropractic">Chiropractic</option>
                    <option value="Physical Therapy">Physical Therapy</option>
                    <option value="Mental Health / Therapy">Mental Health / Therapy</option>
                    <option value="Veterinary">Veterinary</option>
                    <option value="Optometry / Vision">Optometry / Vision</option>
                    <option value="Imaging / Radiology">Imaging / Radiology</option>
                    <option value="Med Spa">Med Spa</option>

                    {/* Beauty / Wellness */}
                    <option value="Tanning Salon">Tanning Salon</option>
                    <option value="Barber Shop">Barber Shop</option>
                    <option value="Hair Salon">Hair Salon</option>
                    <option value="Beauty / Aesthetics">Beauty / Aesthetics</option>
                    <option value="Fitness / Gym">Fitness / Gym</option>

                    {/* Home & Field Services */}
                    <option value="HVAC">HVAC</option>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Roofing">Roofing</option>
                    <option value="Landscaping">Landscaping</option>
                    <option value="Pest Control">Pest Control</option>
                    <option value="Cleaning Services">Cleaning Services</option>
                    <option value="Pool Service">Pool Service</option>
                    <option value="Garage Door">Garage Door</option>
                    <option value="Appliance Repair">Appliance Repair</option>
                    <option value="Moving Company">Moving Company</option>
                    <option value="Construction / Remodeling">Construction / Remodeling</option>
                    <option value="Home Services">Home Services</option>

                    {/* Automotive */}
                    <option value="Auto Repair">Auto Repair</option>
                    <option value="Auto Body">Auto Body</option>
                    <option value="Auto Sales">Auto Sales</option>
                    <option value="Motorcycle / Powersports">Motorcycle / Powersports</option>
                    <option value="Racing / Motorsports">Racing / Motorsports</option>

                    {/* Professional Services */}
                    <option value="Real Estate">Real Estate</option>
                    <option value="Property Management">Property Management</option>
                    <option value="Legal">Legal</option>
                    <option value="Accounting / Tax">Accounting / Tax</option>
                    <option value="Insurance">Insurance</option>
                    <option value="Mortgage / Lending">Mortgage / Lending</option>
                    <option value="Consulting">Consulting</option>
                    <option value="Coaching">Coaching</option>
                    <option value="Marketing">Marketing</option>

                    {/* Commerce */}
                    <option value="Retail">Retail</option>
                    <option value="E-commerce">E-commerce</option>
                    <option value="Restaurant / Food Service">Restaurant / Food Service</option>
                    <option value="Hospitality / Hotel">Hospitality / Hotel</option>

                    {/* Other */}
                    <option value="Software">Software</option>
                    <option value="Education / Tutoring">Education / Tutoring</option>
                    <option value="Nonprofit">Nonprofit</option>
                    <option value="Other">Other</option>
                  </select>


                  <input
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                    value={editIndustry}
                    onChange={(e) => setEditIndustry(e.target.value)}
                  />
                </div>
              </div>

              {/* About your business */}
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  About your business
                </label>
                <textarea
                  className="min-h-[80px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  value={editAbout}
                  onChange={(e) => setEditAbout(e.target.value)}
                  placeholder="Tell Infinity AI what your business does, who you serve, and what callers usually need help with."
                />
                <p className="mt-1 text-[11px] text-slate-600">
                  Workforce will use this to talk like it actually works inside
                  your business.
                </p>
              </div>

              {/* Phone + Email */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Phone
                  </label>
                  <input
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                    value={formatUSPhone(editPhone)}
                    onChange={(e) => setEditPhone(digitsOnly(e.target.value).slice(0, 10))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Company Email
                  </label>
                  <input
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                    value={editCompanyEmail}
                    onChange={(e) => setEditCompanyEmail(e.target.value)}
                  />
                </div>
              </div>

              {/* Hours */}
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Hours of Operation
                </label>
                <textarea
                  className="min-h-[70px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                />
              </div>

              {/* Calls per day & lead destination */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Calls / Day
                  </label>
                  <input
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                    value={editCallsPerDay}
                    onChange={(e) => setEditCallsPerDay(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-600">
                    Lead Destination
                  </label>

                  <select
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500"
                    defaultValue=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setEditLeadDestination(e.target.value);
                    }}
                  >
                    <option value="">Select destination…</option>
                    <option value="email">Email</option>
                    <option value="sms">SMS</option>
                  </select>

                  <input
                    className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                    value={editLeadDestination}
                    onChange={(e) => setEditLeadDestination(e.target.value)}
                  />
                </div>
              </div>

              {/* Voice */}
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Voice
                </label>

                <select
                  className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500"
                  value={
                    AI_VOICE_PRESETS.includes(editAiVoice) ? editAiVoice : ""
                  }
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) return;
                    setEditAiVoice(value);
                  }}
                >
                  <option value="">Select a voice style…</option>
                  {AI_VOICE_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>

                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  value={editAiVoice}
                  onChange={(e) => setEditAiVoice(e.target.value)}
                />

                <p className="mt-1 text-[11px] text-slate-600">
                  Choose a preset above, then tweak the description if you want
                  a specific tone.
                </p>
              </div>

              {/* Personality */}
              <div>
                <label className="mb-1 block text-xs text-slate-600">
                  Personality
                </label>

                <select
                  className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500"
                  value={
                    AI_PERSONALITY_PRESETS.includes(editAiPersonality)
                      ? editAiPersonality
                      : ""
                  }
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) return;
                    setEditAiPersonality(value);
                  }}
                >
                  <option value="">Select a preset…</option>
                  {AI_PERSONALITY_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>

                <textarea
                  className="min-h-[70px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                  value={editAiPersonality}
                  onChange={(e) => setEditAiPersonality(e.target.value)}
                />

                <p className="mt-1 text-[11px] text-slate-600">
                  Pick a preset, then fine-tune how Infinity AI Workforce
                  sounds.
                </p>
              </div>
            </div>

            {profileError && (
              <div className="text-xs text-red-400">{profileError}</div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setProfileEditing(false)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 hover:border-slate-500 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveProfile}
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-slate-100 disabled:opacity-60"
                disabled={profileSaving}
              >
                {profileSaving ? "Saving…" : "Save Profile"}
              </button>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TIER 2 PREVIEW MODAL — AI OFFICE */}
      {showTier2Preview && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-white backdrop-blur-sm">
          <div className="relative w-full max-w-5xl max-h-[90vh] rounded-3xl border border-slate-200 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] overflow-y-auto">
            <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-slate-200 bg-transparent px-5 py-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-sky-300">
                  Tier 2 Preview · AI Office
                </p>
                <h3 className="text-sm font-semibold text-slate-900">
                  Outbound AI Calling + Smart Email Intelligence
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTier2Preview(false)}
                className="h-7 w-7 rounded-full border border-slate-600 text-slate-700 hover:bg-slate-800 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="px-5 py-4 space-y-5 text-xs text-slate-700">
              <div className="space-y-2">
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-sky-300">AI Office</span>{" "}
                  turns Infinity AI Workforce into a full front office in the
                  cloud — inbound calls, outbound follow-ups, and smart email
                  sequences all working together.
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-700">
                  <li>
                    <span className="font-semibold">AI outbound calls:</span>{" "}
                    queue call-backs, confirmations, and reminders for your
                    hottest leads.
                  </li>
                  <li>
                    <span className="font-semibold">
                      Two-way email intelligence:
                    </span>{" "}
                    AI drafts replies, follow-ups, and check-ins so your inbox
                    never goes cold.
                  </li>
                  <li>
                    <span className="font-semibold">Office-level reporting:</span>{" "}
                    see call + email activity from one place instead of bouncing
                    between tools.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-[0_0_30px_rgba(15,23,42,0.8)]">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-600 mb-2">
                  AI Office Dashboard Preview
                </p>
                {/* This is your dedicated Tier 2 preview component */}
                <SecondTierAnalyticsPreview />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-600 mb-2">
                  What AI Office adds on top of AI Assistant
                </p>
                <ul className="grid gap-1 text-slate-700 text-xs sm:grid-cols-2">
                  <li>• Outbound AI call flows for hot & warm leads</li>
                  <li>• AI-written email replies & follow-ups</li>
                  <li>• Daily office recap of calls + emails</li>
                  <li>• Better pipeline visibility inside the dashboard</li>
                </ul>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 pb-4">
                <p className="text-[11px] text-slate-600">
                  Ready to let Infinity AI run your front office?
                </p>
                <a
                  href="/workforce/pricing?tier=2"
                  className="inline-flex items-center rounded-full border border-sky-400 bg-sky-400/10 px-4 py-1.5 text-[11px] font-semibold text-sky-100 hover:bg-sky-400/20 hover:border-sky-300 transition"
                >
                  Upgrade to AI Office
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TIER 3 PREVIEW MODAL — AI BUSINESS */}
      {showTier3Preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white backdrop-blur-sm">
          <div className="relative w-full max-w-6xl max-h-[90vh] rounded-3xl border border-slate-200 bg-white shadow-[0_0_50px_rgba(15,23,42,1)] overflow-y-auto">
            <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-slate-200 bg-transparent px-5 py-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-emerald-300">
                  Tier 3 Preview · AI Business
                </p>
                <h3 className="text-sm font-semibold text-slate-900">
                  Full Infinity AI Brain — Calls, Emails, Analytics & Strategy
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTier3Preview(false)}
                className="h-7 w-7 rounded-full border border-slate-600 text-slate-700 hover:bg-slate-800 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="px-5 py-4 space-y-5 text-xs text-slate-700">
              <div className="space-y-2">
                <p className="text-sm text-slate-700">
                  <span className="font-semibold text-emerald-300">
                    AI Business
                  </span>{" "}
                  unlocks the full{" "}
                  <span className="font-semibold text-emerald-300">
                    Infinity AI Brain
                  </span>
                  — your always-on sales and operations partner.
                </p>
                <p className="text-xs text-slate-700">
                  It doesn&apos;t just answer calls. It studies every transcript,
                  every lead score, every response… then tells you exactly who
                  to call, who to email, and where your money is leaking out of
                  the funnel.
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-700">
                  <li>
                    <span className="font-semibold">
                      AI revenue intelligence:
                    </span>{" "}
                    see your real conversion bottlenecks, not just raw counts.
                  </li>
                  <li>
                    <span className="font-semibold">
                      AI-guided follow-up strategy:
                    </span>{" "}
                    daily and weekly &quot;do this next&quot; suggestions on
                    calls, emails, and re-engagement.
                  </li>
                  <li>
                    <span className="font-semibold">
                      Fully integrated call + email history:
                    </span>{" "}
                    every touchpoint rolls up into one analytics brain.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white/80 p-3 shadow-[0_0_40px_rgba(15,23,42,0.9)]">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-600 mb-2">
                  Live AI Business Analytics Preview
                </p>
                {/* Full analytics dashboard inside the preview, scrollable */}
                <div className="rounded-2xl border border-slate-200 bg-white/80 max-h-[70vh] overflow-y-auto">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
  <div className="text-sm font-semibold text-slate-900">AI Business Analytics</div>
  <p className="mt-1 text-xs text-slate-600">
    Full analytics lives in the Tier 3 Analytics page — this preview is intentionally disabled on Tier 1/2 for stability.
  </p>
</div>
</div>
              </div>

              <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/5 p-4">
                <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-300 mb-1">
                  The Infinity AI Brain
                </p>
                <p className="text-xs text-emerald-100 mb-2">
                  Think of it like a second operator watching your whole
                  business 24/7. It learns from:
                </p>
                <ul className="list-disc list-inside space-y-1 text-xs text-emerald-100">
                  <li>Every call transcript and voicemail</li>
                  <li>Every lead score and status change</li>
                  <li>Every email reply, no-show, and closed deal</li>
                </ul>
                <p className="text-[11px] text-emerald-200 mt-2">
                  Then it comes back with clear, simple marching orders:
                  &quot;Here are today&apos;s hot opportunities. Here are the
                  leads you&apos;re about to lose. Here&apos;s where your best
                  traffic actually comes from.&quot;
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 pb-4">
                <p className="text-[11px] text-slate-600">
                  When you&apos;re ready to run your business on Infinity AI,
                  AI Business is where everything comes together.
                </p>
                <a
                  href="/workforce/pricing?tier=3"
                  className="inline-flex items-center rounded-full border border-emerald-400 bg-emerald-400/10 px-4 py-1.5 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-400/20 hover:border-emerald-300 transition"
                >
                  Upgrade to AI Business
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* ADD LEAD MODAL */}
        {showAddLeadModal && (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 px-4 py-10 backdrop-blur-sm">
            <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                    Infinity AI Workforce
                  </div>
                  <div className="mt-0.5 text-lg font-semibold text-slate-900">
                    Add Lead
                  </div>
                </div>
                <button
                  onClick={() => setShowAddLeadModal(false)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>

              <div className="space-y-3 px-5 py-4">
                {addLeadError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {addLeadError}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <div className="text-xs font-medium text-slate-700">Name</div>
                    <input
                      value={addLeadName}
                      onChange={(e) => setAddLeadName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                      placeholder="Jane Smith"
                    />
                  </label>

                  <label className="block">
                    <div className="text-xs font-medium text-slate-700">Phone</div>
                    <input
                      value={addLeadPhone}
                      onChange={(e) => setAddLeadPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                      placeholder="4805551234"
                    />
                  </label>
                </div>

                <label className="block">
                  <div className="text-xs font-medium text-slate-700">Email</div>
                  <input
                    value={addLeadEmail}
                    onChange={(e) => setAddLeadEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                    placeholder="jane@company.com"
                  />
                  <div className="mt-1 text-[11px] text-slate-500">
                    Enter email or phone (either one is fine).
                  </div>
                </label>

                <label className="block">
                  <div className="text-xs font-medium text-slate-700">Notes</div>
                  <textarea
                    value={addLeadNotes}
                    onChange={(e) => setAddLeadNotes(e.target.value)}
                    className="mt-1 min-h-[90px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-400"
                    placeholder="Optional context..."
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
                <button
                  onClick={() => setShowAddLeadModal(false)}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  disabled={addLeadSaving}
                >
                  Cancel
                </button>
                <button
                  onClick={submitAddLead}
                  className="rounded-full border border-sky-500/60 bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-60"
                  disabled={addLeadSaving}
                >
                  {addLeadSaving ? "Saving..." : "Save Lead"}
                </button>
              </div>
            </div>
          </div>
        )}


    </main>
  );
}
