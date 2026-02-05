"use client";

import React, { useEffect, useMemo, useState } from "react";
import { PendingRepliesSection } from "@/components/workforce/PendingRepliesSection";

type AnalyticsResponse = {
  totalLeads: number;
  statusCounts?: {
    cold: number;
    warm: number;
    hot: number;
    readyToBuy: number;
  };
};

type Appointment = {
  id: string;
  time: string;
  patient: string;
  reason: string;
  provider: string;
  status: "Confirmed" | "Pending" | "Needs Follow-up";
};

type InboxItem = {
  id: string;
  channel: "email" | "sms" | "call";
  from: string;
  phone?: string | null;
  subject?: string;
  preview: string;
  timeLabel: string;
  status: "New" | "Open" | "Done";
};

type OfficeSetup = {
  officeName: string;
  officePhone: string;
  officeEmail: string;
  replyToEmail: string;
  aiVoice: string;
  aiPersonality: string;
  about: string;
};

type CallLog = {
  id: string;
  direction: "inbound" | "outbound";
  name: string;
  phone: string;
  outcome: string;
  timeLabel: string;
  note?: string;
};

type ComposerMode = "ai" | "template" | "instruction" | "manual";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function extractPhone(input?: string | null) {
  if (!input) return null;
  const plusMatch = input.match(/\+\d[\d\s().-]{6,}/);
  if (plusMatch) {
    const cleaned = "+" + plusMatch[0].replace(/[^0-9+]/g, "").replace(/^\+\+/, "+");
    return cleaned.length >= 8 ? cleaned : null;
  }
  const digits = (input.match(/\d/g) || []).join("");
  if (digits.length >= 10) return digits;
  return null;
}

function Card({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="text-base font-semibold text-slate-900">{title}</div>
          {subtitle ? <div className="mt-1 text-sm text-slate-500">{subtitle}</div> : null}
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-widest text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-slate-900">{value}</div>
      {sub ? <div className="mt-1 text-sm text-slate-500">{sub}</div> : null}
    </div>
  );
}

export default function OfficeDashboardClient() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);

  // Appointments
  const [provider, setProvider] = useState("All Providers");
  const [apptStatus, setApptStatus] = useState("All");
  const [selectedDate, setSelectedDate] = useState("Today");

  // Inbox
  const [inboxTab, setInboxTab] = useState<"all" | "email" | "sms" | "call">("all");
  const [inboxStatus, setInboxStatus] = useState<"All" | "New" | "Open" | "Done">("All");
  const [inboxQuery, setInboxQuery] = useState("");
  const [selectedInboxId, setSelectedInboxId] = useState<string | null>(null);

  // Modals
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showCallLogsModal, setShowCallLogsModal] = useState(false);
  const [showCalloutComposer, setShowCalloutComposer] = useState(false);
  const [showSmsComposer, setShowSmsComposer] = useState(false);

  // Setup persistence (localStorage for now)
  const SETUP_KEY = "infinity_ai_office_setup_v1";
  const CALL_LOGS_KEY = "infinity_ai_office_call_logs_v1";

  const [officeSetup, setOfficeSetup] = useState<OfficeSetup>({
    officeName: "",
    officePhone: "",
    officeEmail: "",
    replyToEmail: "",
    aiVoice: "Female – calm and professional",
    aiPersonality: "Professional, calm, and patient — like a medical front desk",
    about: "",
  });

  const [callLogs, setCallLogs] = useState<CallLog[]>([]);

  // Composers
  const [composerBusy, setComposerBusy] = useState(false);

  const [calloutMode, setCalloutMode] = useState<ComposerMode>("ai");
  const [calloutTemplate, setCalloutTemplate] = useState("Appointment confirmation");
  const [calloutInstruction, setCalloutInstruction] = useState("");
  const [calloutManual, setCalloutManual] = useState("");
  const [calloutPreview, setCalloutPreview] = useState("");

  const [smsMode, setSmsMode] = useState<ComposerMode>("ai");
  const [smsTemplate, setSmsTemplate] = useState("Appointment confirmation");
  const [smsInstruction, setSmsInstruction] = useState("");
  const [smsManual, setSmsManual] = useState("");
  const [smsPreview, setSmsPreview] = useState("");

  const CALL_TEMPLATES = useMemo(
    () => [
      "Appointment confirmation",
      "Reschedule request",
      "Missed call follow-up",
      "Insurance / paperwork reminder",
      "Promotion / special offer",
    ],
    []
  );

  const SMS_TEMPLATES = useMemo(
    () => [
      "Appointment confirmation",
      "Reschedule request",
      "Missed call follow-up",
      "Reminder: tomorrow appointment",
      "Promotion / special offer",
    ],
    []
  );

  const appointmentsSeed: Appointment[] = useMemo(
    () => [
      {
        id: "appt_1",
        time: "9:30 AM",
        patient: "New Patient",
        reason: "Intake • Forms + insurance",
        provider: "Dr. Collins",
        status: "Pending",
      },
      {
        id: "appt_2",
        time: "11:00 AM",
        patient: "Sarah M.",
        reason: "Follow-up visit",
        provider: "Dr. Collins",
        status: "Confirmed",
      },
      {
        id: "appt_3",
        time: "2:15 PM",
        patient: "Jake R.",
        reason: "Appointment request hold",
        provider: "Dr. Patel",
        status: "Needs Follow-up",
      },
    ],
    []
  );

  const inboxSeed: InboxItem[] = useMemo(
    () => [
      {
        id: "inb_1",
        channel: "call",
        from: "Unknown Caller",
        phone: "",
        preview: "Missed call — likely appointment inquiry.",
        timeLabel: "10:12 AM",
        status: "New",
      },
      {
        id: "inb_2",
        channel: "sms",
        from: "Jake (480) 555-0199",
        phone: "4805550199",
        preview: "Do you have availability this afternoon?",
        timeLabel: "9:48 AM",
        status: "Open",
      },
      {
        id: "inb_3",
        channel: "email",
        from: "sarah@client.com",
        subject: "Reschedule request",
        preview: "Can we move tomorrow’s appointment to Friday morning?",
        timeLabel: "8:30 AM",
        status: "Open",
      },
      {
        id: "inb_4",
        channel: "email",
        from: "billing@vendor.com",
        subject: "Invoice attached",
        preview: "Please see attached invoice for last month’s supplies.",
        timeLabel: "Yesterday",
        status: "Done",
      },
    ],
    []
  );

  const filteredAppointments = useMemo(() => {
    return appointmentsSeed.filter((a) => {
      if (provider !== "All Providers" && a.provider !== provider) return false;
      if (apptStatus !== "All" && a.status !== apptStatus) return false;
      // selectedDate is UI-only placeholder for now
      void selectedDate;
      return true;
    });
  }, [appointmentsSeed, provider, apptStatus, selectedDate]);

  const filteredInbox = useMemo(() => {
    return inboxSeed.filter((x) => {
      if (inboxTab !== "all" && x.channel !== inboxTab) return false;
      if (inboxStatus !== "All" && x.status !== inboxStatus) return false;
      const haystack = `${x.from} ${x.subject ?? ""} ${x.preview}`.toLowerCase();
      const needle = inboxQuery.trim().toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      return true;
    });
  }, [inboxSeed, inboxTab, inboxStatus, inboxQuery]);

  const selectedInbox = useMemo(() => {
    const id = selectedInboxId ?? filteredInbox[0]?.id ?? null;
    return filteredInbox.find((x) => x.id === id) ?? null;
  }, [selectedInboxId, filteredInbox]);

  const kpis = useMemo(() => {
    const total = analytics?.totalLeads ?? 0;
    const hot = analytics?.statusCounts?.hot ?? 0;
    const warm = analytics?.statusCounts?.warm ?? 0;
    const ready = analytics?.statusCounts?.readyToBuy ?? 0;
    return { total, hot, warm, ready };
  }, [analytics]);

  function getSelectedPhone(): string | null {
    return (
      selectedInbox?.phone ||
      extractPhone(selectedInbox?.from) ||
      extractPhone(officeSetup.officePhone) ||
      null
    );
  }

  function loadOfficeSetup() {
    try {
      const raw = window.localStorage.getItem(SETUP_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      setOfficeSetup((prev) => ({ ...prev, ...parsed }));
    } catch {}
  }

  function saveOfficeSetup() {
    try {
      window.localStorage.setItem(SETUP_KEY, JSON.stringify(officeSetup));
      alert("Office Setup saved ✅");
      setShowSetupModal(false);
    } catch (e: any) {
      alert(e?.message || "Failed to save setup");
    }
  }

  function loadCallLogs() {
    try {
      const raw = window.localStorage.getItem(CALL_LOGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCallLogs(parsed);
          return;
        }
      }
    } catch {}

    setCallLogs([
      {
        id: "cl_1",
        direction: "inbound",
        name: "Unknown Caller",
        phone: "",
        outcome: "Missed",
        timeLabel: "10:12 AM",
        note: "Likely appointment inquiry",
      },
      {
        id: "cl_2",
        direction: "outbound",
        name: "Jake",
        phone: "4805550199",
        outcome: "Follow-up needed",
        timeLabel: "9:55 AM",
        note: "Asked for availability",
      },
      {
        id: "cl_3",
        direction: "inbound",
        name: "Sarah M.",
        phone: "6025550111",
        outcome: "Booked",
        timeLabel: "Yesterday",
        note: "Rescheduled to Friday",
      },
    ]);
  }

  async function sendTodaysReport() {
    try {
      const res = await fetch("/api/workforce/send-todays-report", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Report failed (${res.status})`);
      alert("Today’s report sent ✅");
    } catch (e: any) {
      alert(e?.message || "Could not send report (endpoint missing?)");
    }
  }

  async function generatePreview(kind: "callout" | "sms") {
    setComposerBusy(true);
    try {
      const who = selectedInbox?.from || "Customer";
      const notes = officeSetup.about ? `\nOffice Notes: ${officeSetup.about}` : "";
      const thread = selectedInbox?.preview || "";
      const ctx = `From: ${who}\nThread: ${thread}${notes}`.trim();

      if (kind === "callout") {
        let text = "";
        if (calloutMode === "ai") {
          text = `Call script (AI Suggested)\n\nHi ${who}, this is the office calling to help with your request. How can I assist you today?\n\n(${ctx})`;
        } else if (calloutMode === "template") {
          text = `Call script (${calloutTemplate})\n\nHi ${who}, this is the office calling regarding: ${calloutTemplate}. Can we confirm the details together?\n\n(${ctx})`;
        } else if (calloutMode === "instruction") {
          text = `Call script (AI + Instruction)\n\nInstruction: ${calloutInstruction || "(none)"}\n\nHi ${who}, this is the office calling. ${calloutInstruction || "How can I help you today?"}\n\n(${ctx})`;
        } else {
          text = `Call script (Manual)\n\n${calloutManual || "(empty)"}\n\n(${ctx})`;
        }
        setCalloutPreview(text);
      } else {
        let text = "";
        if (smsMode === "ai") {
          text = `Hi ${who}, this is the office. We can help with your request—what time works best for you?`;
        } else if (smsMode === "template") {
          text = `Hi ${who}, this is the office. ${smsTemplate} — reply with a good time for you.`;
        } else if (smsMode === "instruction") {
          text = smsInstruction || "(instruction missing)";
        } else {
          text = smsManual || "(empty)";
        }
        setSmsPreview(text);
      }
    } finally {
      setComposerBusy(false);
    }
  }

  async function startCalloutFromComposer() {
    const phone = getSelectedPhone();
    if (!phone) {
      alert("No phone number found for this thread.");
      return;
    }

    const payload = {
      leadId: null,
      name: selectedInbox?.from ?? null,
      phone,
      intent: "Office callout",
      notes: selectedInbox?.preview ?? null,
      threadId: selectedInbox?.id ?? null,
      script: calloutPreview || null,
      office: {
        officeName: officeSetup.officeName || null,
        officePhone: officeSetup.officePhone || null,
        officeEmail: officeSetup.officeEmail || null,
        replyToEmail: officeSetup.replyToEmail || null,
        aiVoice: officeSetup.aiVoice || null,
        aiPersonality: officeSetup.aiPersonality || null,
        about: officeSetup.about || null,
      },
    };

    const res = await fetch("/api/workforce/ai-callout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      alert(data?.error || "Callout failed (check outbound call wiring).");
      return;
    }

    alert("AI Callout started ✅");
    setShowCalloutComposer(false);
  }

  async function sendSmsFromComposer() {
    const phone = getSelectedPhone();
    if (!phone) {
      alert("No phone number found for this thread.");
      return;
    }

    const payload = {
      leadId: null,
      name: selectedInbox?.from ?? null,
      phone,
      message: smsPreview || smsManual || null,
      threadId: selectedInbox?.id ?? null,
      office: {
        officeName: officeSetup.officeName || null,
        officePhone: officeSetup.officePhone || null,
        officeEmail: officeSetup.officeEmail || null,
        replyToEmail: officeSetup.replyToEmail || null,
        about: officeSetup.about || null,
      },
    };

    // TODO: wire to real SMS send endpoint
    console.log("SMS payload:", payload);
    alert("SMS queued (stub) ✅ — next step: wire to real SMS endpoint");
    setShowSmsComposer(false);
  }

  useEffect(() => {
    loadOfficeSetup();
    loadCallLogs();
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const res = await fetch("/api/workforce/analytics", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as AnalyticsResponse;
        if (mounted) setAnalytics(data);
      } catch {
        if (mounted) setAnalytics(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-8">
        {/* Header */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-sm font-medium text-slate-500">Infinity AI Workforce</div>
            <h1 className="mt-1 text-3xl font-semibold text-slate-900">
              <span className="text-blue-600">Office</span> Dashboard
            </h1>
            <div className="mt-2 text-slate-600">
              Modern front-desk workflow — appointments, inbox, AI drafts, and follow-ups.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/workforce/dashboard"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              Back to Assistant
            </a>

            <button
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
              onClick={() => setShowSetupModal(true)}
            >
              Setup
            </button>

            <button
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
              onClick={() => setShowCallLogsModal(true)}
            >
              Call Logs
            </button>

            <button
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
              onClick={sendTodaysReport}
            >
              Send Today&apos;s Report
            </button>

            <button
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
              onClick={() => alert("Next: open analytics preview modal (Tier-gated).")}
            >
              Analytics Preview
            </button>

            <button
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
              onClick={() => alert("Next: create appointment (calendar integration).")}
            >
              New Appointment
            </button>

            <button
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
              onClick={() => alert("Next: open unified composer (email/sms).")}
            >
              Quick Reply
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-4">
          <Kpi label="Inbox Items" value={filteredInbox.length} sub="Email • SMS • Calls" />
          <Kpi
            label="Open Threads"
            value={filteredInbox.filter((x) => x.status !== "Done").length}
            sub="Needs attention"
          />
          <Kpi label="Today’s Follow-ups" value={Math.max(1, kpis.warm)} sub="AI suggested" />
          <Kpi label="Priority Leads" value={kpis.ready + kpis.hot} sub={loading ? "Loading…" : "Hot + Ready"} />
        </div>

        {/* STACK */}
        <div className="mt-6 space-y-6">
          {/* Appointments */}
          <Card
            title="Appointments"
            subtitle="Filter by provider, date, and status"
            right={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option>All Providers</option>
                  <option>Dr. Collins</option>
                  <option>Dr. Patel</option>
                </select>

                <select
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option>Today</option>
                  <option>Tomorrow</option>
                  <option>This Week</option>
                </select>

                <select
                  value={apptStatus}
                  onChange={(e) => setApptStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option>All</option>
                  <option>Confirmed</option>
                  <option>Pending</option>
                  <option>Needs Follow-up</option>
                </select>
              </div>
            }
          >
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-slate-600">
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Patient</th>
                    <th className="px-3 py-2">Provider</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((a) => (
                    <tr key={a.id} className="border-t border-slate-200 bg-white">
                      <td className="px-3 py-2 font-medium text-slate-900">{a.time}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">{a.patient}</div>
                        <div className="text-slate-500">{a.reason}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-700">{a.provider}</td>
                      <td className="px-3 py-2">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                            a.status === "Confirmed" && "border-green-200 bg-green-50 text-green-700",
                            a.status === "Pending" && "border-amber-200 bg-amber-50 text-amber-700",
                            a.status === "Needs Follow-up" && "border-blue-200 bg-blue-50 text-blue-700"
                          )}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                            onClick={() => alert("Next: send reminder SMS/email for this appointment.")}
                          >
                            Reminder
                          </button>
                          <button
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                            onClick={() => alert("Next: reschedule workflow + calendar move.")}
                          >
                            Reschedule
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredAppointments.length === 0 ? (
                    <tr className="border-t border-slate-200 bg-white">
                      <td className="px-3 py-6 text-slate-500" colSpan={5}>
                        No appointments match your filters.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Inbox */}
          <Card
            title="Unified Inbox"
            subtitle="Search across email, SMS, and call notes"
            right={
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={inboxQuery}
                  onChange={(e) => setInboxQuery(e.target.value)}
                  placeholder="Search inbox…"
                  className="w-64 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />

                <select
                  value={inboxStatus}
                  onChange={(e) => setInboxStatus(e.target.value as any)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option>All</option>
                  <option>New</option>
                  <option>Open</option>
                  <option>Done</option>
                </select>

                {(["all", "email", "sms", "call"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setInboxTab(t);
                      setSelectedInboxId(null);
                    }}
                    className={cn(
                      "rounded-xl px-3 py-2 text-sm font-medium",
                      t === inboxTab
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                    )}
                  >
                    {t === "all" ? "All" : t.toUpperCase()}
                  </button>
                ))}
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* List */}
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="max-h-[420px] overflow-auto bg-white">
                    {filteredInbox.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setSelectedInboxId(item.id)}
                        className={cn(
                          "w-full border-b border-slate-200 p-3 text-left hover:bg-slate-50",
                          selectedInbox?.id === item.id && "bg-blue-50"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-slate-900">{item.from}</div>
                          <div className="text-xs text-slate-500">{item.timeLabel}</div>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
                            {item.channel}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest",
                              item.status === "New" && "bg-blue-100 text-blue-700",
                              item.status === "Open" && "bg-amber-100 text-amber-700",
                              item.status === "Done" && "bg-slate-100 text-slate-600"
                            )}
                          >
                            {item.status}
                          </span>
                        </div>
                        {item.subject ? <div className="mt-1 text-sm text-slate-800">{item.subject}</div> : null}
                        <div className="mt-1 line-clamp-2 text-sm text-slate-600">{item.preview}</div>
                      </button>
                    ))}
                    {filteredInbox.length === 0 ? (
                      <div className="p-4 text-sm text-slate-500">No results.</div>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Detail */}
              <div className="lg:col-span-7">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  {selectedInbox ? (
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xs font-medium uppercase tracking-widest text-slate-500">From</div>
                          <div className="mt-1 text-lg font-semibold text-slate-900">{selectedInbox.from}</div>
                          {selectedInbox.subject ? (
                            <div className="mt-2 text-sm text-slate-700">{selectedInbox.subject}</div>
                          ) : null}
                        </div>
                        <div className="text-sm text-slate-500">{selectedInbox.timeLabel}</div>
                      </div>

                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                        {selectedInbox.preview}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                          onClick={() => alert("Next: generate AI draft reply and push into Pending Replies.")}
                        >
                          Draft AI Reply
                        </button>

                        <button
                          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                          onClick={() => {
                            if (selectedInbox.channel === "sms") {
                              setShowSmsComposer(true);
                              setSmsPreview("");
                              setSmsManual("");
                              setSmsInstruction("");
                            } else {
                              alert("Next: send now after preview (email).");
                            }
                          }}
                        >
                          Send
                        </button>

                        <button
                          className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
                          onClick={() => {
                            setShowCalloutComposer(true);
                            setCalloutPreview("");
                            setCalloutManual("");
                            setCalloutInstruction("");
                          }}
                        >
                          AI Callout
                        </button>

                        <button
                          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                          onClick={() => setShowCallLogsModal(true)}
                        >
                          Call Logs
                        </button>
                      </div>

                      <div className="mt-3 text-xs text-slate-500">
                        Tier 2 rule: bulk email ✅ • bulk SMS ❌ • preview before send ✅
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-600">Select an inbox item to view details.</div>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Office Automation */}
          <Card title="Office Automation" subtitle="Clinic-style workflows that reduce front-desk load">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {[
                { title: "Missed Call Follow-up", desc: "Auto-draft SMS + email with booking link." },
                { title: "Appointment Reminders", desc: "24h and 2h reminder sequences." },
                { title: "Daily Office Summary", desc: "Managers get a simple morning report." },
              ].map((x, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-sm font-semibold text-slate-900">{x.title}</div>
                  <div className="text-sm text-slate-600">{x.desc}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Pending Replies */}
          <Card title="Pending Replies" subtitle="AI drafts waiting for approval and sending">
            <PendingRepliesSection containerClassName="rounded-xl border border-slate-200 bg-white p-3" />
          </Card>
        </div>

        {/* Setup Modal */}
        {showSetupModal ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-4">
                <div>
                  <div className="text-lg font-semibold text-slate-900">Office Setup</div>
                  <div className="text-sm text-slate-600">
                    Contact info, AI settings, and About/Notes for the AI receptionist.
                  </div>
                </div>
                <button
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  onClick={() => setShowSetupModal(false)}
                >
                  Close
                </button>
              </div>

              <div className="p-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Office Name</label>
                    <input
                      value={officeSetup.officeName}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, officeName: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="e.g., Your Office Name"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Office Phone</label>
                    <input
                      value={officeSetup.officePhone}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, officePhone: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="e.g., 4805550199"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Office Email</label>
                    <input
                      value={officeSetup.officeEmail}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, officeEmail: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="e.g., office@yourdomain.com"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Reply-To Email</label>
                    <input
                      value={officeSetup.replyToEmail}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, replyToEmail: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="e.g., replies@yourdomain.com"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">AI Voice</label>
                    <select
                      value={officeSetup.aiVoice}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, aiVoice: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option>Female – friendly and warm</option>
                      <option>Male – friendly and warm</option>
                      <option>Female – high energy</option>
                      <option>Male – high energy</option>
                      <option>Female – calm and professional</option>
                      <option>Male – calm and professional</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">AI Personality</label>
                    <select
                      value={officeSetup.aiPersonality}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, aiPersonality: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      <option>Professional, calm, and patient — like a medical front desk</option>
                      <option>Friendly, upbeat, and helpful — like a great receptionist</option>
                      <option>Direct, concise, and efficient — like an office manager</option>
                      <option>Warm, empathetic, and reassuring — like a patient coordinator</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 space-y-2">
                    <label className="text-sm font-medium text-slate-700">About / Office Notes</label>
                    <textarea
                      value={officeSetup.about}
                      onChange={(e) => setOfficeSetup((p) => ({ ...p, about: e.target.value }))}
                      className="min-h-[160px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="Promos, closures, time off, scheduling rules, special instructions, etc."
                    />
                    <div className="text-xs text-slate-500">
                      Used by AI Callout + AI replies so the receptionist stays aligned with your office.
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <button
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    onClick={() => setShowSetupModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    onClick={saveOfficeSetup}
                  >
                    Save Setup
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Callout Composer Modal */}
        {showCalloutComposer ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-4">
                <div>
                  <div className="text-lg font-semibold text-slate-900">AI Callout</div>
                  <div className="text-sm text-slate-600">
                    Choose a mode, generate a preview, then start the call.
                  </div>
                </div>
                <button
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  onClick={() => setShowCalloutComposer(false)}
                >
                  Close
                </button>
              </div>

              <div className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-sm font-medium text-slate-700">Mode</label>
                  <select
                    value={calloutMode}
                    onChange={(e) => setCalloutMode(e.target.value as ComposerMode)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="ai">AI Suggested</option>
                    <option value="template">Template</option>
                    <option value="instruction">AI + Instruction</option>
                    <option value="manual">Manual Script</option>
                  </select>

                  {calloutMode === "template" ? (
                    <select
                      value={calloutTemplate}
                      onChange={(e) => setCalloutTemplate(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      {CALL_TEMPLATES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  ) : null}
                </div>

                {calloutMode === "instruction" ? (
                  <div className="mt-3 space-y-2">
                    <div className="text-sm font-medium text-slate-700">Instruction</div>
                    <textarea
                      value={calloutInstruction}
                      onChange={(e) => setCalloutInstruction(e.target.value)}
                      className="min-h-[90px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="Tell the AI what to accomplish on this call."
                    />
                  </div>
                ) : null}

                {calloutMode === "manual" ? (
                  <div className="mt-3 space-y-2">
                    <div className="text-sm font-medium text-slate-700">Manual call script</div>
                    <textarea
                      value={calloutManual}
                      onChange={(e) => setCalloutManual(e.target.value)}
                      className="min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="Type the exact script you want used."
                    />
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    disabled={composerBusy}
                    onClick={() => generatePreview("callout")}
                  >
                    {composerBusy ? "Generating…" : "Generate Preview"}
                  </button>

                  <button
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    disabled={composerBusy}
                    onClick={startCalloutFromComposer}
                  >
                    Start Callout
                  </button>
                </div>

                <div className="mt-4">
                  <div className="text-sm font-medium text-slate-700">Preview</div>
                  <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
{calloutPreview || "Click “Generate Preview” to create a call script preview."}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* SMS Composer Modal */}
        {showSmsComposer ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-4">
                <div>
                  <div className="text-lg font-semibold text-slate-900">SMS Composer</div>
                  <div className="text-sm text-slate-600">
                    Choose a mode, generate a preview, then send (Tier 2: per-client only).
                  </div>
                </div>
                <button
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  onClick={() => setShowSmsComposer(false)}
                >
                  Close
                </button>
              </div>

              <div className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-sm font-medium text-slate-700">Mode</label>
                  <select
                    value={smsMode}
                    onChange={(e) => setSmsMode(e.target.value as ComposerMode)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="ai">AI Suggested</option>
                    <option value="template">Template</option>
                    <option value="instruction">AI + Instruction</option>
                    <option value="manual">Manual Message</option>
                  </select>

                  {smsMode === "template" ? (
                    <select
                      value={smsTemplate}
                      onChange={(e) => setSmsTemplate(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                      {SMS_TEMPLATES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  ) : null}
                </div>

                {smsMode === "instruction" ? (
                  <div className="mt-3 space-y-2">
                    <div className="text-sm font-medium text-slate-700">Instruction</div>
                    <textarea
                      value={smsInstruction}
                      onChange={(e) => setSmsInstruction(e.target.value)}
                      className="min-h-[90px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="Tell the AI what you want the SMS to say."
                    />
                  </div>
                ) : null}

                {smsMode === "manual" ? (
                  <div className="mt-3 space-y-2">
                    <div className="text-sm font-medium text-slate-700">Manual SMS</div>
                    <textarea
                      value={smsManual}
                      onChange={(e) => setSmsManual(e.target.value)}
                      className="min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      placeholder="Type the exact SMS message to send."
                    />
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    disabled={composerBusy}
                    onClick={() => generatePreview("sms")}
                  >
                    {composerBusy ? "Generating…" : "Generate Preview"}
                  </button>

                  <button
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    disabled={composerBusy}
                    onClick={sendSmsFromComposer}
                  >
                    Send SMS
                  </button>
                </div>

                <div className="mt-4">
                  <div className="text-sm font-medium text-slate-700">Preview</div>
                  <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
{smsPreview || "Click “Generate Preview” to create an SMS preview."}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Call Logs Modal */}
        {showCallLogsModal ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-5xl rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-4">
                <div>
                  <div className="text-lg font-semibold text-slate-900">Call Logs</div>
                  <div className="text-sm text-slate-600">Incoming + outgoing calls</div>
                </div>
                <button
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  onClick={() => setShowCallLogsModal(false)}
                >
                  Close
                </button>
              </div>

              <div className="p-4">
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr className="text-slate-600">
                        <th className="px-3 py-2">Time</th>
                        <th className="px-3 py-2">Direction</th>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Phone</th>
                        <th className="px-3 py-2">Outcome</th>
                        <th className="px-3 py-2">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {callLogs.map((c) => (
                        <tr key={c.id} className="border-t border-slate-200 bg-white">
                          <td className="px-3 py-2 text-slate-700">{c.timeLabel}</td>
                          <td className="px-3 py-2">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                                c.direction === "inbound" && "border-slate-200 bg-slate-50 text-slate-700",
                                c.direction === "outbound" && "border-blue-200 bg-blue-50 text-blue-700"
                              )}
                            >
                              {c.direction}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{c.name}</td>
                          <td className="px-3 py-2 text-slate-700">{c.phone || "—"}</td>
                          <td className="px-3 py-2 text-slate-700">{c.outcome}</td>
                          <td className="px-3 py-2 text-slate-500">{c.note || ""}</td>
                        </tr>
                      ))}
                      {callLogs.length === 0 ? (
                        <tr className="border-t border-slate-200 bg-white">
                          <td className="px-3 py-6 text-slate-500" colSpan={6}>
                            No calls yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 text-xs text-slate-500">
                  Next step: wire call logs to your real call transcript DB endpoint (incoming + outgoing).
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-8 text-xs text-slate-400">
          Infinity AI Workforce — Office • Calm UI for all-day use • Built for front-desk operations
        </div>
      </div>
    </div>
  );
}
