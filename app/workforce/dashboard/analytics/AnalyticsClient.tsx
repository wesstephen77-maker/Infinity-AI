"use client";

function safeDate(v: any) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatApptRange(startISO: string, endISO: string, timeZone?: string) {
  const tz = (timeZone && String(timeZone).trim()) || "America/Phoenix";
  const start = safeDate(startISO);
  const end = safeDate(endISO);
  if (!start || !end) return { dateLabel: "—", timeLabel: "—", tz };

  const dateLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
    year: "numeric",
    timeZone: tz,
  }).format(start);

  const startTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  }).format(start);

  const endTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: tz,
  }).format(end);

  return { dateLabel, timeLabel: `${startTime} – ${endTime}`, tz };
}

function extractPhone(input?: string | null) {
  if (!input) return null;

  const plusMatch = String(input).match(/\+\d[\d\s().-]{6,}/);
  if (plusMatch) {
    const cleaned = "+" + plusMatch[0].replace(/[^0-9+]/g, "").replace(/^\+\+/, "+");
    const digits = cleaned.replace(/\D/g, "");
    if (digits.length >= 11) return "+" + digits.slice(-11);
    return cleaned.length >= 8 ? cleaned : null;
  }

  const digits = (String(input).match(/\d/g) || []).join("");
  if (digits.length >= 10) return digits.slice(-10);
  return null;
}

function extractEmail(input?: string | null) {
  if (!input) return null;
  const m = String(input).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0] : null;
}

function formatUSPhone(phone?: string | null) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) {
    const a = digits.slice(0, 3);
    const b = digits.slice(3, 6);
    const c = digits.slice(6);
    return `(${a}) ${b}-${c}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    const a = digits.slice(1, 4);
    const b = digits.slice(4, 7);
    const c = digits.slice(7);
    return `+1 (${a}) ${b}-${c}`;
  }
  return phone ? String(phone) : "";
}

function stripInfinityApptMeta(input?: string | null) {
  const text = (input || "").toString();
  return text
    .replace(/----\s*INFINITY_APPT_META\s*----[\s\S]*?----\s*\/INFINITY_APPT_META\s*----/g, "")
    .trim();
}

function parsePatientInfoFromDescription(input?: string | null) {
  const cleaned = stripInfinityApptMeta(input || "");

  const pick = (re: RegExp) => {
    const m = cleaned.match(re);
    return m ? String(m[1] || "").trim() : "";
  };

  
      // Prefer structured meta payload (stable across wording changes)
      // ---- INFINITY_APPT_META ----
      // { "patientName": "...", "patientPhone": "...", "patientEmail": "...", "title": "..." }
      // ---- /INFINITY_APPT_META ----
            const __rawDesc = (arguments as any)?.[0];
      const metaMatch = String(__rawDesc || "").match(/----\s*INFINITY_APPT_META\s*----\s*([\s\S]*?)\s*----\s*\/INFINITY_APPT_META\s*----/i);
      let meta: any = null;
      if (metaMatch && metaMatch[1]) {
        try { meta = JSON.parse(metaMatch[1].trim()); } catch {}
      }
      const name = (meta?.patientName || meta?.name || meta?.contactName || "").toString().trim() || pick(/(?:Name|Contact|Client):\s*([^\n\r]+)/i);
      const phone = (meta?.patientPhone || meta?.phone || meta?.contactPhone || "").toString().trim() || pick(/Phone:\s*([^\n\r]+)/i);
      const email = (meta?.patientEmail || meta?.email || meta?.contactEmail || "").toString().trim() || pick(/Email:\s*([^\n\r]+)/i);

  let notes = "";
  const notesMatch = cleaned.match(/Notes:\s*([\s\S]*)/i);
  if (notesMatch) notes = String(notesMatch[1] || "").trim();

  if (!notes) {
        notes = cleaned
      .replace(/(?:Name|Contact|Client):\s*[^\n\r]+/gi, "")
      .replace(/Phone:\s*[^\n\r]+/gi, "")
      .replace(/Email:\s*[^\n\r]+/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  return { cleaned, name, phone, email, notes };
}

/* eslint-disable @typescript-eslint/no-unused-vars */
import { useEffect, useMemo, useState } from "react";
import OfficeNewAppointmentModal from "@/components/workforce/OfficeNewAppointmentModal";
import { PendingRepliesSection } from "@/components/workforce/PendingRepliesSection";

const OfficeNewAppointmentModalAny = OfficeNewAppointmentModal as any;

type LeadStatus = "cold" | "warm" | "hot" | "readyToBuy";

type Lead = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  leadScore: number | null;
  leadStatus: LeadStatus | null;
  smsOptOut: boolean | null;
  lastContactAt: string | null;
  lastContactType: string | null;
};

type AnalyticsResponse = {
  totalLeads: number;
  statusCounts: {
    cold: number;
    warm: number;
    hot: number;
    readyToBuy: number;
  };
  sourceCounts: Record<string, number>;
  avgScore: number;
  leads: Lead[];
  hotLeads: Lead[];
  warmLeads: Lead[];
  coldLeads: Lead[];
  readyLeads: Lead[];
};

type FollowupItem = {
  leadId: string;
  name: string;
  email: string | null;
  reason: string;
};

type FollowupsResponse = {
  call: FollowupItem[];
  email: FollowupItem[];
  reengage: FollowupItem[];
};

export default function WorkforceAnalyticsPage() {
  // =========================
  // Appointments (Google Calendar) — Tier 3 (mirrors Tier 2)
  // =========================
  const [apptRangeDays, setApptRangeDays] = useState<7 | 14 | 30>(7);
  const [apptSearch, setApptSearch] = useState("");
  const [apptLoading, setApptLoading] = useState(false);
  const [apptError, setApptError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<any[]>([]);

  async function loadAppointments(days: number) {
    setApptLoading(true);
    setApptError(null);
    try {
      const res = await fetch(`/api/workforce/calendar/events?context=business&days=${days}&max=50`, { method: "GET" });
      const data = await res.json().catch(() => ({}));
      if (!data?.ok) throw new Error(data?.error || "Failed to load appointments");
      setAppointments(Array.isArray(data.items) ? data.items : []);
    } catch (e: any) {
      setApptError(e?.message || "Failed to load appointments");
      setAppointments([]);
    } finally {
      setApptLoading(false);
    }
  }

  useEffect(() => {
    loadAppointments(apptRangeDays);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apptRangeDays]);

  const filteredCalAppointments = useMemo(() => {
    const q = apptSearch.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter((a) => {
      const attendeeEmails = (a.attendees || []).map((x: any) => x.email).join(" ");
      const haystack = `${a.title} ${a.description} ${a.location} ${attendeeEmails}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [appointments, apptSearch]);

  function connectGoogleCalendar() {
    const returnTo = "/workforce/dashboard/analytics";
    window.location.href = "/api/workforce/calendar/connect?returnTo=" + encodeURIComponent(returnTo);
  }

  // Appointment modal (Tier 3 uses the same component as Tier 2)
  const [showApptModal, setShowApptModal] = useState(false);
  const [apptCreating, setApptCreating] = useState(false);

  const [apptPatientName, setApptPatientName] = useState("");
  const [apptPatientPhone, setApptPatientPhone] = useState("");
  const [apptPatientEmail, setApptPatientEmail] = useState("");

  const [apptTitle, setApptTitle] = useState("");
  const [apptDescription, setApptDescription] = useState("");

  const [apptShowTime, setApptShowTime] = useState(false);
  const [apptStart, setApptStart] = useState("");
  const [apptEnd, setApptEnd] = useState("");
  const [apptTimeZone, setApptTimeZone] = useState("America/Phoenix");

  function openAppointmentFromLeadDraft() {
    // Seed from Add Lead fields (these exist in Tier 3)
    try {
      setApptPatientName(String(addLeadName || "").trim());
      setApptPatientPhone(String(addLeadPhone || "").trim());
      setApptPatientEmail(String(addLeadEmail || "").trim());
      setApptDescription(String(addLeadNotes || "").trim());
      setApptTitle(
        (String(addLeadName || "").trim()
          ? `Appointment — ${String(addLeadName || "").trim()}`
          : "New Appointment")
      );
    } catch (e: any) {
      // ignore seed errors
    }
    setShowAddLeadModal(false);
    setShowApptModal(true);
  }

  function openAppointmentBlank() {
    setApptPatientName("");
    setApptPatientPhone("");
    setApptPatientEmail("");
    setApptTitle("New Appointment");
    setApptDescription("");
    setApptShowTime(false);
    setApptStart("");
    setApptEnd("");
    setApptTimeZone("America/Phoenix");
    setShowApptModal(true);
  }

  async function submitAppointmentTier3() {
    setApptCreating(true);
    try {
      const payload = {
        patientName: apptPatientName,
        patientPhone: apptPatientPhone,
        patientEmail: apptPatientEmail,
        title: apptTitle,
        description: apptDescription,
        start: apptStart,
        end: apptEnd,
        timeZone: apptTimeZone,
      };

      if (!apptShowTime) {
        // Lead-only save (no Google Calendar event)
        const res = await fetch("/api/workforce/calendar/events/create?context=business", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!data?.ok) throw new Error(data?.error || "Failed to save lead-only appointment");
      } else {
        // Create Google Calendar event
        const res = await fetch("/api/workforce/calendar/events/create?context=business", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!data?.ok) throw new Error(data?.error || "Failed to create calendar appointment");
      }

      setShowApptModal(false);
      await loadAppointments(apptRangeDays);
    } catch (e: any) {
      setApptError(e?.message || "Failed to create appointment");
    } finally {
      setApptCreating(false);
    }
  }

  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  
  // Canonical leads array for this page (prevents undefined 'leads' runtime errors)
  const leads: Lead[] = ((analytics as any)?.leads ?? (analytics as any)?.visibleLeads ?? (analytics as any)?.data?.leads ?? []) as Lead[];
const [insights, setInsights] = useState<string>("");
  const [followups, setFollowups] = useState<FollowupsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LeadStatus>("all");
  const [minScore, setMinScore] = useState<number>(0);

  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string>("");
  const [showHelp, setShowHelp] = useState(false);

  const [reportEmails, setReportEmails] = useState("");
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [sendingReport, setSendingReport] = useState(false);

  // Selection + bulk email
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState<"none" | "reengage" | "promo">("none");
  const [bulkSubject, setBulkSubject] = useState("");
  const [bulkBody, setBulkBody] = useState("");
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkTargetIds, setBulkTargetIds] = useState<string[]>([]);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  
  const [bulkLeadOverrides, setBulkLeadOverrides] = useState<Lead[]>([]);
const [bulkTemplate, setBulkTemplate] = useState<"checkin" | "offer" | "update">("checkin");
  const [bulkPromptNote, setBulkPromptNote] = useState("");
  const [bulkGenerating, setBulkGenerating] = useState(false);

  // Edit/Delete
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [deleteLeadId, setDeleteLeadId] = useState<string | null>(null);
  const [deleteLeadName, setDeleteLeadName] = useState<string | null>(null);

  const [actionStatus, setActionStatus] = useState<string>("");

  // Single lead modal
  const [singleMode, setSingleMode] = useState<"email" | "call" | null>(null);
  const [singleLead, setSingleLead] = useState<Lead | null>(null);
  const [singleTemplate, setSingleTemplate] = useState<
    | "checkin"
    | "update"
    | "schedule"
    | "appointment_reminder"
    | "appointment_confirmation"
    | "reschedule_request"
    | "missed_appointment_followup"
    | "missed_call_voicemail_followup"
    | "paperwork_intake"
    | "billing_insurance_questions"
    | "review_request"
    | "general_followup"
>("checkin");
  const [singleInstructions, setSingleInstructions] = useState("");
  const [singleCallScript, setSingleCallScript] = useState<string>("");
  const [singleCallGenerating, setSingleCallGenerating] = useState(false);
  const [singleProcessing, setSingleProcessing] = useState(false);

  // Status trackers
  const [smsStatus, setSmsStatus] = useState<Record<string, string>>({});

  // --- SMS Composer (Lead row "Send SMS") ---
  const [smsLead, setSmsLead] = useState<Lead | null>(null);
  const [smsBody, setSmsBody] = useState<string>("");
  

  
  const [smsMode, setSmsMode] = useState<"appointment_confirm" | "appointment_reminder" | "reschedule" | "running_late" | "previsit_instructions" | "postvisit_followup" | "touch_base" | "quote_followup" | "next_steps_link" | "still_interested" | "referral_request" | "review_request" | "special_offer" | "limited_time_deal" | "new_service_announcement" | "reengagement" | "payment_reminder" | "faq_quick_reply">("touch_base");
  const [smsExtraGuidance, setSmsExtraGuidance] = useState<string>("");
  const [smsGenerating, setSmsGenerating] = useState<boolean>(false);
  const [smsCtx, setSmsCtx] = useState<{
    box?: string;
    intent?: string;
    appointmentTitle?: string | null;
    appointmentStartISO?: string | null;
    offsetMinutes?: number | null;
    lastInboundText?: string | null;
  } | null>(null);

  function buildSmsPrompt(mode: typeof smsMode) {
    // Mode selection is authoritative: it controls both intent and guidance.
    // We still allow extra guidance to refine the message, but it cannot change the intent.
    const specs: Record<string, { label: string; box: "appointments" | "lead_search" | "promotions" | "support"; intent: string; prompt: string }> = {
      // Appointments
      appointment_confirm: {
        label: "Appointment Confirmation",
        box: "appointments",
        intent: "appointment confirmation",
        prompt: "Write a professional appointment confirmation SMS. If an appointment title/time is known, reference it briefly. Ask them to reply YES to confirm or RESCHEDULE to change it. Keep it friendly, clear, and under 2 sentences.",
      },
      appointment_reminder: {
        label: "Appointment Reminder",
        box: "appointments",
        intent: "appointment reminder",
        prompt: "Write a short, professional appointment reminder. If date/time is known, include it; otherwise say 'your upcoming appointment'. Ask them to reply YES to confirm or RESCHEDULE to change it. Keep it under 2 sentences.",
      },
      reschedule: {
        label: "Reschedule Request",
        box: "appointments",
        intent: "reschedule request",
        prompt: "Write a professional reschedule SMS. Acknowledge the reschedule and ask ONE clear question offering 2–3 broad windows (e.g., tomorrow morning, tomorrow afternoon, or later this week). End with: Reply with the best option for you. Keep it under 2 sentences.",
      },
      running_late: {
        label: "Late / Running Behind",
        box: "appointments",
        intent: "running late notice",
        prompt: "Write a professional running-late SMS. Apologize briefly, give an updated ETA window, and offer a simple choice: reply OK to keep the time or RESCHEDULE to move it. Keep it calm, respectful, and under 2 sentences.",
      },
      previsit_instructions: {
        label: "Pre-Visit Instructions",
        box: "appointments",
        intent: "pre-visit instructions",
        prompt: "Write a professional pre-visit instructions SMS. Mention 1–2 key items (forms/ID/arrive early) without being wordy. Ask them to reply YES to confirm they received it or RESCHEDULE if needed. Keep it under 2 sentences.",
      },
      postvisit_followup: {
        label: "Post-Visit Follow-Up",
        box: "appointments",
        intent: "post-visit follow-up",
        prompt: "Write a professional post-visit follow-up SMS. Thank them briefly, mention next steps at a high level, and ask ONE clear question (e.g., 'Any questions for us?' or 'Would you like us to schedule the next step?'). Keep it under 2 sentences.",
      },

      // Sales / follow-up
      touch_base: {
        label: "Touching Base",
        box: "lead_search",
        intent: "follow-up",
        prompt: "Write a professional, human follow-up SMS. Remind them why we’re reaching out in one short clause, then ask ONE clear question. End with an easy CTA like: 'Want to do a quick call this week?' Keep it under 2 sentences.",
      },
      quote_followup: {
        label: "Quote Follow-Up",
        box: "lead_search",
        intent: "quote follow-up",
        prompt: "Write a professional quote follow-up SMS. Reference the quote, ask if they have any questions, and include a simple CTA: 'Would you like to move forward or hop on a quick call?' Keep it under 2 sentences.",
      },
      next_steps_link: {
        label: "Next Steps / Link Share",
        box: "lead_search",
        intent: "next steps link",
        prompt: "Write a professional next-steps SMS. Mention you’re sending the next step/link (use placeholder [link]) and ask them to reply YES to proceed or ask a question. Keep it under 2 sentences.",
      },
      still_interested: {
        label: "Still Interested? Nudge",
        box: "lead_search",
        intent: "still interested",
        prompt: "Write a professional 'still interested' nudge. Be polite and low-pressure, offer an easy out, and ask a simple question like: 'Should I keep this open for you?' Keep it under 2 sentences.",
      },
      referral_request: {
        label: "Referral Request",
        box: "lead_search",
        intent: "referral request",
        prompt: "Write a professional referral request SMS. Thank them briefly, then ask if they know 1–2 people who could benefit; invite them to reply with a name/number or ask for permission to send them a link. Keep it under 2 sentences.",
      },
      review_request: {
        label: "Review Request",
        box: "lead_search",
        intent: "review request",
        prompt: "Write a professional review request SMS. Thank them, explain it helps, and ask if they’d be willing to leave a quick review with a placeholder link [review link]. Keep it under 2 sentences.",
      },

      // Promotions
      special_offer: {
        label: "Special Offer / Promo",
        box: "promotions",
        intent: "special offer",
        prompt: "Write a professional promo SMS that doesn’t feel spammy. Lead with the benefit, include one concrete offer detail, and end with a clear CTA like: 'Want me to save you a spot?' Keep it under 2 sentences and under 320 characters.",
      },
      limited_time_deal: {
        label: "Limited-Time Deal",
        box: "promotions",
        intent: "limited time deal",
        prompt: "Write a professional limited-time deal SMS. Include a real deadline window (e.g., 'through Friday'), the benefit, and a direct CTA: 'Reply YES and we’ll get you booked.' Keep it under 2 sentences.",
      },
      new_service_announcement: {
        label: "New Service / Product Announcement",
        box: "promotions",
        intent: "new service announcement",
        prompt: "Write a professional new service/product announcement SMS. State what’s new, the main benefit, and invite a reply for details or to book. Keep it under 2 sentences.",
      },
      reengagement: {
        label: "Re-Engagement",
        box: "promotions",
        intent: "re-engagement",
        prompt: "Write a professional re-engagement SMS for someone we haven’t heard from. Acknowledge it’s been a bit, remind them what we can help with, and ask a low-pressure question like: 'Want to pick this back up?' Keep it under 2 sentences.",
      },

      // Support / operations
      payment_reminder: {
        label: "Payment Reminder / Invoice Link",
        box: "support",
        intent: "payment reminder",
        prompt: "Write a professional payment reminder SMS. Be polite, mention the invoice/payment link placeholder [invoice link], and ask if they need help. Keep it under 2 sentences.",
      },
      faq_quick_reply: {
        label: "Quick FAQ Reply",
        box: "support",
        intent: "faq response",
        prompt: "Write a professional FAQ reply SMS (hours/location/pricing range). Answer clearly in one sentence and add one short follow-up question. Keep it under 2 sentences.",
      },
    };


    // TWO CONTENT SENTENCES RULE (opt-out is appended automatically elsewhere)
    // Some modes need more substance; otherwise we end up with 1 sentence + opt-out.
    const needsTwoContent = new Set([
      "postvisit_followup",
      "touch_base",
      "quote_followup",
      "still_interested",
      "referral_request",
      "review_request",
      "special_offer",
      "limited_time_deal",
      "new_service_announcement",
      "reengagement",
      "payment_reminder",
      "faq_quick_reply",
    ]);

    const enforceTwo = needsTwoContent.has(String(mode));

    const spec = specs[String(mode)] || specs.touch_base;
    const base = String(spec.prompt || "").trim();

    if (!enforceTwo) return base;

    
    return (
      base +
      " IMPORTANT: Write exactly TWO short CONTENT sentences (not counting opt-out). Sentence 1: context/thanks/benefit. Sentence 2: ONE clear question/CTA. Keep it human."
    );
  }


  async function regenerateBusinessSms(lead: any) {
    if (!lead?.phone) return alert("No phone number found for this lead.");
    setSmsGenerating(true);
    try {
      const mode = smsMode || "touch_base";
      // Mode selection is authoritative for generation intent/box
      const ctxBox = (smsCtx?.box || "unknown");
      const modeSpecs: Record<string, { box: "appointments" | "lead_search" | "promotions" | "support"; intent: string }> = {
        appointment_confirm: { box: "appointments", intent: "appointment confirmation" },
        appointment_reminder: { box: "appointments", intent: "appointment reminder" },
        reschedule: { box: "appointments", intent: "reschedule request" },
        running_late: { box: "appointments", intent: "running late notice" },
        previsit_instructions: { box: "appointments", intent: "pre-visit instructions" },
        postvisit_followup: { box: "appointments", intent: "post-visit follow-up" },

        touch_base: { box: "lead_search", intent: "follow-up" },
        quote_followup: { box: "lead_search", intent: "quote follow-up" },
        next_steps_link: { box: "lead_search", intent: "next steps link" },
        still_interested: { box: "lead_search", intent: "still interested" },
        referral_request: { box: "lead_search", intent: "referral request" },
        review_request: { box: "lead_search", intent: "review request" },

        special_offer: { box: "promotions", intent: "special offer" },
        limited_time_deal: { box: "promotions", intent: "limited time deal" },
        new_service_announcement: { box: "promotions", intent: "new service announcement" },
        reengagement: { box: "promotions", intent: "re-engagement" },

        payment_reminder: { box: "support", intent: "payment reminder" },
        faq_quick_reply: { box: "support", intent: "faq response" },
      };

      const spec = modeSpecs[String(mode)] || modeSpecs.touch_base;
      const finalBox = spec.box || (ctxBox as any);
      const ctxIntent = spec.intent;

      const promptBase = buildSmsPrompt(mode);
      const extra = String(smsExtraGuidance || "").trim();

      // If operator provided Extra Guidance, it is AUTHORITATIVE (must be reflected in the SMS).
      // Keep it human and incorporate it naturally (prefer sentence #1).
      const prompt = extra
        ? (
            promptBase +
            " IMPORTANT: The operator added REQUIRED extra guidance. You MUST incorporate it (do not ignore it): " +
            '"' + extra.replace(/"/g, '\\"') + '"' +
            ". Work it in naturally (prefer the first sentence). If it’s a fact (e.g., birthday), acknowledge it explicitly."
          )
        : promptBase;

      const variationSeed = String(Date.now()).slice(-6);
      const prior = String(smsBody || "").trim();

      const promptWithVariation =
        prompt +
        ` VARIATION SEED: ${variationSeed}.` +
        ` IMPORTANT: Generate a NEW draft variation (different wording) while keeping the same intent.` +
        (prior ? ` Avoid reusing the same exact phrasing as this prior draft: "${prior.replace(/"/g, '\\"')}".` : "") +
        ` Keep it human.`;


      const body = await generateSmsFor({
        box: finalBox,
        intent: ctxIntent,
        name: lead?.name || null,
        phone: lead?.phone || null,
        email: lead?.email || null,
        leadId: lead?.id || null,
        threadId: (lead as any)?.id || null,
        appointmentTitle: smsCtx?.appointmentTitle || null,
        offsetMinutes: typeof smsCtx?.offsetMinutes === "number" ? smsCtx!.offsetMinutes : null,
        lastInboundText: smsCtx?.lastInboundText || null,
        prompt: promptWithVariation,
        temperature: 0.6,
      });

      setSmsBody(body);
    } catch (e: any) {
      setSmsBody(
        `Hey${lead?.name ? " " + lead.name : ""}, this is Infinity AI Workforce following up. Reply here with any questions or to book a quick call. Reply STOP to opt out.`
      );
    } finally {
      setSmsGenerating(false);
    }
  }
async function generateSmsFor(args: {
    box?: string;
    intent?: string;
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    leadId?: string | null;
    threadId?: string | null;
    appointmentTitle?: string | null;
    offsetMinutes?: number | null;
    lastInboundText?: string | null;
    prompt?: string;
    temperature?: number | null;
  }) {
    const res = await fetch("/api/workforce/sms/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        box: args.box || "unknown",
        intent: args.intent || null,
        name: args.name || null,
        phone: args.phone || null,
        email: args.email || null,
        leadId: args.leadId || null,
        threadId: args.threadId || null,
        appointmentTitle: args.appointmentTitle || null,
        offsetMinutes: typeof args.offsetMinutes === "number" ? args.offsetMinutes : null,
        lastInboundText: args.lastInboundText || null,
        prompt: args.prompt || "Write a concise, natural appointment SMS.",
        temperature: typeof args.temperature === "number" ? args.temperature : null,
      }),
    });

    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j?.ok) throw new Error(j?.error || "SMS generate failed");
    return String(j.body || "").trim();
  }
const [smsSending, setSmsSending] = useState(false);
  const [smsSendStatus, setSmsSendStatus] = useState<string | null>(null);

  function openSmsComposer(lead: Lead, opts?: {
    box?: string;
    intent?: string;
    appointmentTitle?: string | null;
    appointmentStartISO?: string | null;
    offsetMinutes?: number | null;
    lastInboundText?: string | null;
  }) {
    if (!lead?.phone) return alert("This lead does not have a phone number on file.");
    if ((lead as any).smsOptOut) return alert("This lead has opted out of SMS.");

    setSmsLead(lead);
    setSmsSendStatus(null);
    setSmsBody("");

    const isAppt = (opts?.box === "appointments");
    setSmsCtx({
      box: opts?.box || (isAppt ? "appointments" : "lead_search"),
      intent: opts?.intent || undefined,
      appointmentTitle: opts?.appointmentTitle || null,
      appointmentStartISO: opts?.appointmentStartISO || null,
      offsetMinutes: typeof opts?.offsetMinutes === "number" ? opts!.offsetMinutes : null,
      lastInboundText: opts?.lastInboundText || null,
    });

    // Default mode depending on context
    setSmsMode(isAppt ? "appointment_confirm" : "touch_base");
    setSmsExtraGuidance("");

    // Auto-generate once on open (so user sees something immediately),
    // but the user can change mode + click Generate again.
    (async () => {
      try {
        const mode = isAppt ? "appointment_confirm" : "touch_base";
        const modeSpecs: Record<string, { box: "appointments" | "lead_search" | "promotions" | "support"; intent: string }> = {
          appointment_confirm: { box: "appointments", intent: "appointment confirmation" },
          appointment_reminder: { box: "appointments", intent: "appointment reminder" },
          reschedule: { box: "appointments", intent: "reschedule request" },
          running_late: { box: "appointments", intent: "running late notice" },
          previsit_instructions: { box: "appointments", intent: "pre-visit instructions" },
          postvisit_followup: { box: "appointments", intent: "post-visit follow-up" },

          touch_base: { box: "lead_search", intent: "follow-up" },
          quote_followup: { box: "lead_search", intent: "quote follow-up" },
          next_steps_link: { box: "lead_search", intent: "next steps link" },
          still_interested: { box: "lead_search", intent: "still interested" },
          referral_request: { box: "lead_search", intent: "referral request" },
          review_request: { box: "lead_search", intent: "review request" },

          special_offer: { box: "promotions", intent: "special offer" },
          limited_time_deal: { box: "promotions", intent: "limited time deal" },
          new_service_announcement: { box: "promotions", intent: "new service announcement" },
          reengagement: { box: "promotions", intent: "re-engagement" },

          payment_reminder: { box: "support", intent: "payment reminder" },
          faq_quick_reply: { box: "support", intent: "faq response" },
        };

        const spec = modeSpecs[String(mode)] || modeSpecs.touch_base;

        const prompt = buildSmsPrompt(mode);
        const body = await generateSmsFor({
          box: spec.box,
          intent: spec.intent,
          name: lead.name || null,
          phone: lead.phone || null,
          email: (lead as any).email || null,
          leadId: (lead as any).id || null,
          threadId: (lead as any).id || null,
          appointmentTitle: opts?.appointmentTitle || null,
          offsetMinutes: typeof opts?.offsetMinutes === "number" ? opts!.offsetMinutes : null,
          lastInboundText: opts?.lastInboundText || null,
          prompt,
        });
        setSmsBody(body);
      } catch {
        setSmsBody(
          `Hey${lead.name ? " " + lead.name : ""}, this is Infinity AI Workforce following up. Reply here with any questions or to book a quick call. Reply STOP to opt out.`
        );
      }
    })();
  }

  function closeSmsComposer() {
    setSmsLead(null);
    setSmsBody("");
    setSmsSending(false);
    setSmsSendStatus(null);
  }

  async function sendSmsFromComposer() {
    if (!smsLead?.phone) return alert("No phone number found for this lead.");
    const msg = (smsBody || "").trim();
    if (!msg) return alert("Please enter a message before sending.");

    setSmsSending(true);
    setSmsSendStatus(null);
    setActionStatus("");

    try {
      const res = await fetch("/api/workforce/sms/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: smsLead.phone, message: msg }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error("[WorkforceAnalyticsPage] sms/send error:", errJson);
        setSmsSendStatus(errJson.error || "SMS send failed. Make sure /api/workforce/sms/send is implemented.");
        return;
      }

      setSmsSendStatus("Sent ✅");
      setSmsStatus((prev) => ({ ...prev, [smsLead.phone!]: "sent" }));
      setTimeout(() => setSmsStatus((prev) => ({ ...prev, [smsLead.phone!]: "" })), 2500);

      setTimeout(() => closeSmsComposer(), 900);
    } finally {
      setSmsSending(false);
    }
  }

  const [callStatus, setCallStatus] = useState<Record<string, string>>({});
  const [emailStatus, setEmailStatus] = useState<Record<string, string>>({});

  // Transcript modal
  const [transcriptLead, setTranscriptLead] = useState<Lead | null>(null);
  const [transcriptText, setTranscriptText] = useState("");
  const [transcriptLoading, setTranscriptLoading] = useState(false);

  // Feedback modal
  
  // ---------- ADD LEAD (Tier 3) ----------
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [addLeadName, setAddLeadName] = useState("");
  const [addLeadEmail, setAddLeadEmail] = useState("");
  const [addLeadPhone, setAddLeadPhone] = useState("");
  const [addLeadNotes, setAddLeadNotes] = useState("");
  const [addLeadSaving, setAddLeadSaving] = useState(false);
  const [addLeadError, setAddLeadError] = useState<string | null>(null);

  // ---------- APPOINTMENTS (Tier 3) ----------
  const [calendarConnected, setCalendarConnected] = useState<boolean | null>(null);

  const [showNewApptModal, setShowNewApptModal] = useState(false);
    // Tier 2 behavior: lead-only by default, toggle ON to create in Google Calendar
    function openAppointmentModalFromLeadFields() {
    // seed from the lead modal fields
    setApptPatientName((addLeadName || "").trim());
    setApptPatientPhone((addLeadPhone || "").trim());
    setApptPatientEmail((addLeadEmail || "").trim());

    const seededTitle = ((addLeadNotes || "").trim() ? (addLeadNotes || "").trim() : "New Appointment");
    setApptTitle(seededTitle);
    setApptDescription((addLeadNotes || "").trim());

    // start lead-only (matches Tier 2 default)
    setApptShowTime(false);
    setApptStart("");
    setApptEnd("");
    setApptTimeZone("America/Phoenix");

    setShowNewApptModal(true);
  }

  async function submitAppointment() {
    setApptCreating(true);
    try {
      const payload = {
        name: (apptPatientName || "").trim() || null,
        phone: (apptPatientPhone || "").trim() || null,
        email: (apptPatientEmail || "").trim() || null,
        title: (apptTitle || "").trim() || "Appointment",
        description: (apptDescription || "").trim() || "",
        start: (apptStart || "").trim() || null,
        end: (apptEnd || "").trim() || null,
        timeZone: (apptTimeZone || "").trim() || "America/Phoenix",
      };

      // Lead-only (no calendar)
      if (!apptShowTime) {
        const res = await fetch("/api/workforce/calendar/events/create?context=business", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: payload.name,
            phone: payload.phone,
            email: payload.email,
            reason: payload.title,
            description: payload.description,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) throw new Error(data?.error || "Failed to create lead appointment");
        setShowNewApptModal(false);
        setShowAddLeadModal(false);
        window.location.reload();
        return;
      }

      // Time ON → create Google Calendar event
      const res = await fetch("/api/workforce/calendar/events/create?context=business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: payload.title,
          description: payload.description,
          start: payload.start,
          end: payload.end,
          timeZone: payload.timeZone,
          attendeeEmail: payload.email,
          attendeeName: payload.name,
          attendeePhone: payload.phone,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Failed to create Google Calendar appointment");

      setShowNewApptModal(false);
      setShowAddLeadModal(false);
      window.location.reload();
    } catch (e: any) {
      alert(e?.message || "Failed to create appointment.");
    } finally {
      setApptCreating(false);
    }
  }


  function openAddLeadModal() {
    setAddLeadError(null);
    setAddLeadName("");
    setAddLeadEmail("");
    setAddLeadPhone("");
    setAddLeadNotes("");
    setShowAddLeadModal(true);
  }

  async function submitAddLead() {
    setAddLeadError(null);

    const name = (addLeadName || "").trim();
    const email = (addLeadEmail || "").trim();
    const phone = (addLeadPhone || "").trim();
    const notes = (addLeadNotes || "").trim();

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

      setShowAddLeadModal(false);

      // Keep it simple + consistent: refresh to pull from Prisma
      window.location.reload();
    } catch (e: any) {
      setAddLeadError(e?.message || "Failed to add lead.");
    } finally {
      setAddLeadSaving(false);
    }
  }

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackContact, setFeedbackContact] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [aRes, iRes, fRes] = await Promise.all([
          fetch("/api/workforce/analytics"),
          fetch("/api/workforce/insights"),
          fetch("/api/workforce/followups"),
        ]);

        if (aRes.ok) setAnalytics(await aRes.json());
        if (iRes.ok) {
          const i = await iRes.json();
          setInsights(i.insights ?? "");
        }
        if (fRes.ok) setFollowups(await fRes.json());
      } catch (err) {
        console.error("[WorkforceAnalyticsPage] load error:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filteredLeads = useMemo(() => {
    if (!analytics) return [];
    const q = search.trim().toLowerCase();
    const leadsSafe = (analytics as any)?.leads || (analytics as any)?.visibleLeads || (analytics as any)?.data?.leads || [];
    return (Array.isArray(leadsSafe) ? leadsSafe : []).filter((lead) => {
      if (q) {
        const hit =
          (lead.name || "").toLowerCase().includes(q) ||
          (lead.email || "").toLowerCase().includes(q) ||
          (lead.phone || "").toLowerCase().includes(q) ||
          (lead.source || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (statusFilter !== "all") {
        if ((lead.leadStatus ?? "cold") !== statusFilter) return false;
      }
      if (minScore > 0) {
        const score = lead.leadScore ?? 0;
        if (score < minScore) return false;
      }
      return true;
    });
  }, [analytics, search, statusFilter, minScore]);

  const isLeadSelected = (id: string) => selectedLeadIds.includes(id);

  const toggleLeadSelected = (id: string) => {
    setSelectedLeadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllFiltered = () => setSelectedLeadIds(filteredLeads.map((l) => l.id));
  const clearSelection = () => setSelectedLeadIds([]);

  function openEditLead(lead: Lead) {
    setEditLead(lead);
    setShowEditModal(true);
  }

  function closeEditModal() {
    setShowEditModal(false);
    setEditLead(null);
  }

  function openDeleteLead(lead: Lead) {
    setDeleteLeadId(lead.id);
    setDeleteLeadName(lead.name || lead.email || "this lead");
  }

  function closeDeleteModal() {
    setDeleteLeadId(null);
    setDeleteLeadName(null);
  }

  function openBulkMode(mode: "reengage" | "promo", overrideIds?: string[]) {
    if (!analytics) return;

    const baseIds = overrideIds && overrideIds.length ? overrideIds : selectedLeadIds;
    if (!baseIds.length) {
      alert("Select at least one lead first for bulk email.");
      return;
    }

    setBulkMode(mode);
    setBulkSubject("");
    setBulkBody("");
    setBulkTemplate("checkin");
    setBulkPromptNote("");
    setBulkTargetIds(baseIds);
    setBulkSelectedIds([]);
  }

  function closeBulkModal() {
    setBulkMode("none");
    setBulkLeadOverrides([]);
    setBulkSubject("");
    setBulkBody("");
    setBulkPromptNote("");
    setBulkTargetIds([]);
    setBulkSelectedIds([]);
  }

  async function handleBulkSend() {
    if (bulkMode === "none") return;
    if (!bulkSelectedIds.length) return alert("No recipients selected.");
    if (!bulkSubject.trim() || !bulkBody.trim()) return alert("Please provide both a subject and body for the email.");

    // ✅ If only ONE lead is selected, treat this as a SINGLE email (Business route),
    // not a bulk email. This prevents FEATURE_BULK_EMAIL issues and avoids bulk-only errors.
    if (bulkSelectedIds.length === 1) {
      const id = bulkSelectedIds[0];
      const lead = leads.find((l: any) => l?.id === id) || null;
      const to = String((lead as any)?.email || "").trim();
      const name = String((lead as any)?.name || "").trim();

      if (!to) {
        alert("No email found for this lead.");
        return;
      }

      setBulkSending(true);
      setActionStatus("");

      try {
        const res = await fetch("/api/workforce/business/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to,
            name: name || undefined,
            subject: bulkSubject,
            text: bulkBody, // send as text; route will enforce signature
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          console.error("[WorkforceAnalyticsPage] business-send-email error:", errJson);
          alert(errJson.error || "Single email failed.");
          return;
        }

        setActionStatus("Email sent to 1 lead.");
        closeBulkModal();
        clearSelection();
      } finally {
        setBulkSending(false);
      }

      return;
    }

    setBulkSending(true);
    setActionStatus("");

    try {
      const res = await fetch("/api/workforce/bulk-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadIds: bulkSelectedIds,
          subject: bulkSubject,
          body: bulkBody,
          mode: bulkMode,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error("[WorkforceAnalyticsPage] bulk-email error:", errJson);
        alert(errJson.error || "Bulk email failed. Make sure /api/workforce/bulk-email is implemented.");
        return;
      }

      setActionStatus(
        `${bulkMode === "reengage" ? "Re-engage" : "Promotion"} email sent to ${bulkSelectedIds.length} lead(s).`
      );
      closeBulkModal();
      clearSelection();
    } finally {
      setBulkSending(false);
    }
  }

  async function handleGenerateBulkEmail() {
    if (bulkMode === "none") return;
    if (!bulkSelectedIds.length) return alert("No recipients selected for AI generation.");

    setBulkGenerating(true);
    try {
      const res = await fetch("/api/workforce/bulk-email/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadIds: bulkSelectedIds,
          mode: bulkMode,
          template: bulkTemplate,
          note: bulkPromptNote,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error("[WorkforceAnalyticsPage] bulk-email generate error:", errJson);
        alert(errJson.error || "AI generation failed. Make sure /api/workforce/bulk-email/generate is implemented.");
        return;
      }

      const data = await res.json();
      if (data.subject) setBulkSubject(data.subject);
      if (data.body) setBulkBody(data.body);
    } finally {
      setBulkGenerating(false);
    }
  }

  async function handleConfirmDeleteLead() {
    if (!deleteLeadId) return;

    setActionStatus("");
    const res = await fetch("/api/workforce/leads/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: deleteLeadId }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      console.error("[WorkforceAnalyticsPage] delete lead error:", errJson);
      alert(errJson.error || "Delete failed. Make sure /api/workforce/leads/delete is implemented.");
      return;
    }

    setActionStatus("Lead deleted and related records cleaned up.");
    closeDeleteModal();
    window.location.reload();
  }

  async function handleSaveEditLead() {
    if (!editLead) return;

    setActionStatus("");
    const res = await fetch("/api/workforce/leads/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editLead),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      console.error("[WorkforceAnalyticsPage] update lead error:", errJson);
      alert(errJson.error || "Update failed. Make sure /api/workforce/leads/update is implemented.");
      return;
    }

    setActionStatus("Lead updated successfully.");
    closeEditModal();
    window.location.reload();
  }

  async function handleCallLead(leadId: string, instructions?: string) {
    if (!analytics) return alert("Analytics not loaded yet. Please try again in a moment.");
    const leadsSafe = (analytics as any)?.leads ?? [];
    const lead = leadsSafe.find((l: any) => l.id === leadId);
    if (!lead) return alert("Could not find that lead in analytics.");
    if (!lead.phone) return alert("This lead does not have a phone number on file.");

    setActionStatus("Triggering outbound AI call...");
    const res = await fetch("/api/workforce/outbound-call", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId,
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        source: lead.source,
        note: instructions ?? null,
      }),
    });

    if (!res.ok) {
      let errText = "";
      try { errText = await res.text(); } catch { errText = ""; }
      let errJson: any = null;
      try { errJson = errText ? JSON.parse(errText) : null; } catch { errJson = null; }

      console.error("[WorkforceAnalyticsPage] outbound-call failed:", {
        status: res.status,
        statusText: res.statusText,
        json: errJson,
        text: errText,
      });

      alert((errJson && errJson.error) || errText || "Outbound AI call failed. Check server logs for more detail.");
      setActionStatus("");
      return;
    }

    setActionStatus("Outbound AI call triggered for this lead.");
    setCallStatus((prev) => ({ ...prev, [leadId]: "called" }));
    setTimeout(() => setCallStatus((prev) => ({ ...prev, [leadId]: "" })), 2500);
  }

  async function handleSubmitFeedback() {
    if (!feedbackText.trim()) return alert("Please enter your feedback before sending.");

    setFeedbackSending(true);
    setActionStatus("");
    try {
      const res = await fetch("/api/workforce/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: feedbackText, contact: feedbackContact || null }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error("[WorkforceAnalyticsPage] feedback error:", errJson);
        alert(errJson.error || "Feedback failed to send. Make sure /api/workforce/feedback is implemented.");
        return;
      }

      setFeedbackText("");
      setFeedbackContact("");
      setShowFeedbackModal(false);
      setActionStatus("Thank you for your feedback — the Infinity AI team has been notified.");
    } finally {
      setFeedbackSending(false);
    }
  }

  async function openTranscript(lead: Lead) {
    setTranscriptLead(lead);
    setTranscriptText("");
    setTranscriptLoading(true);

    try {
      const res = await fetch("/api/workforce/transcripts?leadId=" + encodeURIComponent(lead.id));
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error("[WorkforceAnalyticsPage] transcript error:", errJson);
        setTranscriptText(errJson.error || "Could not load transcript for this lead.");
        return;
      }
      const data = await res.json();
      setTranscriptText(data.transcript || "No transcript found yet for this lead.");
    } finally {
      setTranscriptLoading(false);
    }
  }

  function closeTranscriptModal() {
    setTranscriptLead(null);
    setTranscriptText("");
    setTranscriptLoading(false);
  }

  async function handleSendFollowupEmail(leadId: string, kind: "email" | "reengage") {
    const res = await fetch("/api/workforce/email-drafts/send-followup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, kind }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      console.error("[WorkforceAnalyticsPage] send-followup error:", errJson);
      alert(errJson.error || "Follow-up email failed. Make sure send-followup is implemented.");
      return;
    }

    setActionStatus(kind === "email" ? "Follow-up email generated/sent for this lead." : "Re-engage email generated/sent for this lead.");
    setEmailStatus((prev) => ({ ...prev, [leadId]: "sent" }));
    setTimeout(() => setEmailStatus((prev) => ({ ...prev, [leadId]: "" })), 2500);
  }

  // ---------- SUGGESTED FOLLOW-UPS (UI dismiss + review/send) ----------
  const [dismissedFollowups, setDismissedFollowups] = useState<Record<string, boolean>>({});

  function followupKey(mode: "call" | "email" | "reengage", leadId: string) {
    return `${mode}:${leadId}`;
  }

  function dismissFollowup(mode: "call" | "email" | "reengage", leadId: string) {
    setDismissedFollowups((prev) => ({ ...prev, [followupKey(mode, leadId)]: true }));
  }

  function handleReviewFollowupEmail(item: FollowupItem) {
    // Find the lead in analytics so we can use the SAME single-lead preview/help AI flow
    const list = ((analytics as any)?.leads ?? []) as Lead[];
    const lead = list.find((l) => l.id === item.leadId);

    if (!lead) {
      alert("Could not find this lead in Analytics. Try refreshing.");
      return;
    }

    // Prefill the Help AI instructions with the follow-up reason
    setSingleInstructions(item.reason ? `Follow-up reason:\n${item.reason}` : "");
    openSingleAction(lead, "email");

    // Auto-hide from suggestions once you initiate the follow-up flow
    dismissFollowup("email", item.leadId);
  }


  async function handleSendSms(phone: string) {
    if (!phone) return alert("This lead does not have a phone number on file.");

    setActionStatus("");
    const res = await fetch("/api/workforce/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone,
        message:
          "Hey, this is Infinity AI Workforce following up. Reply here with any questions or to book a quick call. Reply STOP to opt out.",
      }),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      console.error("[WorkforceAnalyticsPage] sms/send error:", errJson);
      alert(errJson.error || "SMS send failed. Make sure /api/workforce/sms/send is implemented.");
      return;
    }

    setSmsStatus((prev) => ({ ...prev, [phone]: "sent" }));
    setTimeout(() => setSmsStatus((prev) => ({ ...prev, [phone]: "" })), 2500);
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportStatus("");
    setImporting(true);

    try {
      const text = await file.text();
      const rows = text
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter((r) => r.length > 0);

      if (rows.length < 2) {
        setImportStatus("CSV appears to be empty or missing data rows.");
        return;
      }

      const headers = rows[0]
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean);

      if (!headers.length) {
        setImportStatus("Could not detect headers in CSV.");
        return;
      }

      const normalizedHeaders = headers.map((h) => h.toLowerCase());
      const leadsToImport: Array<Record<string, unknown>> = [];

      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i].split(",");
        const raw: Record<string, string> = {};
        normalizedHeaders.forEach((key, idx) => {
          raw[key] = (cols[idx] ?? "").trim();
        });

        const email =
          raw["email"] ||
          raw["e-mail"] ||
          raw["mail"] ||
          raw["email address"] ||
          "";

        if (!email) continue;

        const name = raw["name"] || raw["full name"] || raw["fullname"] || raw["contact"] || "";
        const phone = raw["phone"] || raw["phone number"] || raw["mobile"] || raw["cell"] || "";
        const source = raw["source"] || raw["lead source"] || raw["origin"] || "import:csv";

        const scoreRaw = raw["leadscore"] || raw["score"] || "";
        const leadScore = scoreRaw ? Number(scoreRaw) : undefined;

        const leadStatus = (raw["leadstatus"] || raw["status"] || raw["stage"] || "") as string;

        const lastContactAt = raw["lastcontactat"] || raw["last contact at"] || raw["last_contact_at"] || "";
        const lastContactType = raw["lastcontacttype"] || raw["last contact type"] || raw["last_contact_type"] || "";
        const message = raw["message"] || raw["notes"] || raw["note"] || raw["comment"] || "";

        leadsToImport.push({
          name: name || null,
          email,
          phone: phone || null,
          source,
          leadScore: Number.isFinite(leadScore as number) ? (leadScore as number) : undefined,
          leadStatus: leadStatus || null,
          lastContactAt: lastContactAt || null,
          lastContactType: lastContactType || null,
          message: message || null,
        });
      }

      if (!leadsToImport.length) {
        setImportStatus("No valid leads found in CSV (need at least an email column).");
        return;
      }

      setImportStatus(`Parsed ${leadsToImport.length} lead(s). Uploading to Workforce...`);

      const res = await fetch("/api/workforce/import-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leads: leadsToImport, defaultSource: "import:csv", autoScore: true }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        setImportStatus(`Import failed: ${errJson.error || "Unknown server error"}`);
        return;
      }

      const result = await res.json();
      setImportStatus(`Import complete: ${result.imported} new, ${result.updated} updated, ${result.skipped} skipped.`);
      setTimeout(() => window.location.reload(), 1200);
    } finally {
      setImporting(false);
    }
  }

  // Single-lead modal helpers
  function openSingleAction(lead: Lead, mode: "email" | "call") {
    setSingleLead(lead);
    setSingleMode(mode);
    setSingleTemplate(mode === "email" ? "checkin" : "appointment_confirmation");
    setSingleInstructions("");
    setSingleCallScript("");
    setSingleCallGenerating(false);

    setSingleProcessing(false);
  }

  function closeSingleModal() {
    setSingleLead(null);
    setSingleMode(null);
    setSingleInstructions("");
    setSingleCallScript("");
    setSingleCallGenerating(false);

    setSingleProcessing(false);
  }

  async function generateSingleCallScript() {
    if (!singleLead) return;
    if (!analytics) return alert("Analytics not loaded yet. Please try again in a moment.");

    const leadsSafe = (analytics as any)?.leads ?? [];
    const lead = leadsSafe.find((l: any) => l.id === (singleLead as any).id) || singleLead;

    const phone = (lead as any)?.phone || (singleLead as any)?.phone;
    if (!phone) return alert("This lead does not have a phone number on file.");

    const callType = (() => {
      switch (singleTemplate) {
        case "appointment_reminder":
          return "appointment reminder";
        case "appointment_confirmation":
          return "appointment confirmation";
        case "reschedule_request":
          return "reschedule request";
        case "missed_appointment_followup":
          return "missed appointment follow-up";
        case "missed_call_voicemail_followup":
          return "missed call / voicemail follow-up";
        case "paperwork_intake":
          return "paperwork / intake";
        case "billing_insurance_questions":
          return "billing / insurance questions";
        case "review_request":
          return "review request";
        case "general_followup":
          return "general follow-up";
        case "schedule":
          return "schedule appointment";
        case "checkin":
          return "quick check-in";
        case "update":
          return "share update / next steps";
        default:
          return "general follow-up";
      }
    })();

    try {
      setSingleCallGenerating(true);
      setActionStatus("Generating AI call script...");

      const genRes = await fetch("/api/workforce/callout/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: (lead as any)?.id || null,
          name: (lead as any)?.name || (singleLead as any)?.name || null,
          phone,
          callType,
          guidance: singleInstructions || null,
        }),
      });

      if (!genRes.ok) {
        let errText = "";
        try { errText = await genRes.text(); } catch { errText = ""; }
        console.error("[AnalyticsClient] callout/generate failed:", { status: genRes.status, text: errText });
        alert("Script generation failed. Check server logs.");
        setActionStatus("");
        return;
      }

      const genJson = await genRes.json().catch(() => ({}));
      const script = String((genJson as any)?.script || "").trim();
      if (!script) {
        alert("AI returned an empty script. Try adding guidance.");
        setActionStatus("");
        return;
      }

      setSingleCallScript(script);
      setActionStatus("Script ready ✅");
      setTimeout(() => setActionStatus(""), 1500);
    } finally {
      setSingleCallGenerating(false);
    }
  }


  function handleSingleConfirm() {
    if (!singleLead || !singleMode) return;

    if (singleMode !== "email") {
      (async () => {
        try {
          if (!analytics) return alert("Analytics not loaded yet. Please try again in a moment.");
          const leadsSafe = (analytics as any)?.leads ?? [];
          const lead = leadsSafe.find((l: any) => l.id === singleLead.id);
          if (!lead) return alert("Could not find that lead in analytics.");
          if (!lead.phone) return alert("This lead does not have a phone number on file.");

          setSingleProcessing(true);
          const noteToSend =
            (singleCallScript || "").trim() ||
            (singleInstructions ? String(singleInstructions) : null);

          setActionStatus("Triggering outbound AI call...");
          const res = await fetch("/api/workforce/outbound-call", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              leadId: lead.id,
              name: lead.name,
              phone: lead.phone,
              email: lead.email,
              source: lead.source,
              note: noteToSend,
            }),
          });

          if (!res.ok) {
            let errText = "";
            try { errText = await res.text(); } catch { errText = ""; }
            let errJson: any = null;
            try { errJson = errText ? JSON.parse(errText) : null; } catch { errJson = null; }

            console.error("[WorkforceAnalyticsPage] outbound-call failed:", {
              status: res.status,
              statusText: res.statusText,
              json: errJson,
              text: errText,
            });

            alert((errJson && errJson.error) || errText || "Outbound AI call failed. Check server logs for more detail.");
            setActionStatus("");
            return;
          }

          setActionStatus("Outbound AI call triggered for this lead.");
          setCallStatus((prev) => ({ ...prev, [lead.id]: "called" }));
          setTimeout(() => setCallStatus((prev) => ({ ...prev, [lead.id]: "" })), 2500);

          closeSingleModal();
        } finally {
          setSingleProcessing(false);
        }
      })();

      return;
    }

    if (singleMode === "email") {
      // SINGLE AI EMAIL (also supports appointment pseudo-leads like 'appt-<id>')
      setBulkMode("reengage");
      setBulkTemplate(singleTemplate === "update" ? "update" : singleTemplate === "checkin" ? "checkin" : "offer");
      setBulkPromptNote(singleInstructions);

      // Seed recipients directly so the modal always has something to send to,
      // even if this lead is not in the main 'leads' list.
      setBulkLeadOverrides([singleLead as any]);
      setBulkSelectedIds([singleLead.id]);

      setSingleProcessing(false);
      closeSingleModal();
      return;
    }

    handleCallLead(singleLead.id, singleInstructions);
    setSingleProcessing(false);
    closeSingleModal();
  }


  async function handleSendDailyReport() {
    setReportStatus(null);

    const recipients = String(reportEmails || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

    if (!recipients.length) {
      setReportStatus("Add at least one recipient email.");
      return;
    }

    setSendingReport(true);

    try {
      const res = await fetch("/api/workforce/daily-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipients }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to send daily report.");
      }

      setReportStatus("Daily summary queued. Your recipients should receive it shortly.");
      setTimeout(() => setReportStatus(null), 6000);
    } catch (err: any) {
      console.error("Daily report error:", err);
      setReportStatus(err?.message || "Error sending daily report. Check logs.");
    } finally {
      setSendingReport(false);
    }
  }

  function escapeCsvCell(value: string): string {
    if (value.includes(",") || value.includes('"') || value.includes("\n")) return `"${value.replace(/"/g, '""')}"`;
    return value;
  }

  function leadsToCsv(leads: Lead[]): string {
    const header = ["id", "name", "email", "phone", "source", "leadScore", "leadStatus", "lastContactAt", "lastContactType"];
    const rows = leads.map((l) => [
      l.id,
      l.name ?? "",
      l.email ?? "",
      l.phone ?? "",
      l.source ?? "",
      String(l.leadScore ?? ""),
      l.leadStatus ?? "",
      l.lastContactAt ?? "",
      l.lastContactType ?? "",
    ]);
    return header.join(",") + "\n" + rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
  }

  function downloadCsv(filename: string, leads: Lead[]) {
    const csv = leadsToCsv(leads);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.setAttribute("download", filename);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Bulk modal list/selection
  const bulkLeads = useMemo(() => {
  const byId = new Map<string, Lead>();
  for (const l of leads) byId.set(l.id, l);
  for (const l of bulkLeadOverrides) byId.set(l.id, l);
  return bulkSelectedIds.map((id) => byId.get(id)).filter(Boolean) as Lead[];
}, [leads, bulkSelectedIds, bulkLeadOverrides]);
const allBulkIds = bulkLeads.map((l: any) => l.id);
  const allBulkSelected = allBulkIds.length > 0 && allBulkIds.every((id: string) => bulkSelectedIds.includes(id));

  function toggleBulkLead(id: string) {
    setBulkSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleBulkSelectAll() {
    setBulkSelectedIds(allBulkSelected ? [] : allBulkIds);
  }

  if (loading || !analytics) {
    return (
      <div className="min-h-screen bg-white text-slate-900 p-6">
        <div className="mb-4">
  <div className="text-[11px] uppercase tracking-[0.18em] text-slate-900">Infinity AI Workforce</div>
  <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
    <span className="text-sky-600">Business</span> Dashboard
  </h1>
</div>
        <p className="text-slate-600">Loading analytics...</p>
      </div>
    );
  }

  const { totalLeads, statusCounts, avgScore, sourceCounts, hotLeads, warmLeads, readyLeads } = analytics;

  const hotConversion = totalLeads > 0 ? ((statusCounts.hot + statusCounts.readyToBuy) / totalLeads) * 100 : 0;
  const warmConversion = totalLeads > 0 ? (statusCounts.warm / totalLeads) * 100 : 0;

  const bulkIsSingle = bulkLeads.length === 1;
  const bulkModeLabel = bulkMode === "reengage" ? (bulkIsSingle ? "AI Email" : "Re-Engage Email") : "Promotion Email";const bulkTitle = bulkMode === "none" ? "" : bulkIsSingle ? bulkModeLabel : `Bulk ${bulkModeLabel}`;

  return (
    <div className="min-h-screen bg-sky-50 text-slate-900 p-6 space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-slate-600">
            Infinity AI Workforce
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            <span className="text-sky-600">Business</span> Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time intelligence on calls, emails, and lead quality so you know exactly who to call next.
          </p>

          <div className="mt-3">
            <a
              href="/workforce/dashboard"
              className="inline-flex items-center justify-center rounded-full bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700"
            >
              Back to Assistant
            </a>
          </div>

          {importStatus && <p className="text-[11px] text-emerald-600 mt-1">{importStatus}</p>}
          {actionStatus && <p className="text-[11px] text-sky-600 mt-1">{actionStatus}</p>}

          <div className="mt-3 flex flex-col gap-1 text-[11px] max-w-md">
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="text"
                value={reportEmails}
                onChange={(e) => setReportEmails(e.target.value)}
                placeholder="Daily report emails (comma-separated)"
                className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs min-w-[220px]"
              />
              <button
                type="button"
                onClick={handleSendDailyReport}
                disabled={sendingReport}
                className="px-3 py-1.5 text-xs rounded-full border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
              >
                {sendingReport ? "Sending Report..." : "Send Today's Report"}
              </button>
            </div>
            {reportStatus && <span className="text-[10px] text-emerald-600">{reportStatus}</span>}
          </div>
        </div>

        {/* RIGHT SIDE ACTIONS */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Left cluster: Add + Import + Help */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openAppointmentBlank}
              className="px-3 py-1.5 text-xs rounded-full border border-slate-300 bg-white hover:bg-slate-50"
            >
              + Add Lead / Add Appointment
            </button>

            <label className="px-3 py-1.5 text-xs rounded-full border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white cursor-pointer inline-flex items-center gap-1 shadow-[0_0_20px_rgba(14,165,233,0.25)]">
              <span>{importing ? "Importing..." : "Import Leads (CSV)"}</span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleCsvFileChange}
                disabled={importing}
              />
            </label>

            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="px-4 py-1.5 text-xs rounded-full border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-2 text-slate-800 shadow-sm"
            >
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] text-slate-700 mr-0.5">?</span>
              Import Help
            </button>
          </div>

          {/* Middle cluster: Exports */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => downloadCsv("workforce-leads-all.csv", leads)}
              className="px-3 py-1.5 text-xs rounded-full border border-slate-300 bg-white hover:bg-slate-50"
            >
              Export CSV (All Leads)
            </button>
            <button
              onClick={() => downloadCsv("workforce-leads-hot-ready.csv", [...hotLeads, ...readyLeads])}
              className="px-3 py-1.5 text-xs rounded-full border border-slate-300 bg-white hover:bg-slate-50"
            >
              Export Hot / Ready
            </button>
            <button
              onClick={() => downloadCsv("workforce-leads-filtered.csv", filteredLeads)}
              className="px-3 py-1.5 text-xs rounded-full border border-slate-300 bg-white hover:bg-slate-50"
            >
              Export Filtered
            </button>
          </div>

          {/* Far right: Feedback */}
          <button
            type="button"
            onClick={() => setShowFeedbackModal(true)}
            className="ml-auto px-3 py-1.5 text-xs rounded-full border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
          >
            Send Beta Feedback
          </button>
        </div>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <KpiCard label="Total Leads (30 days)" value={totalLeads} />
        <KpiCard label="Hot Leads" value={statusCounts.hot} sub="Actively interested" />
        <KpiCard label="Warm Leads" value={statusCounts.warm} sub="Needs nurture" />
        <KpiCard label="Cold Leads" value={statusCounts.cold} sub="Low engagement" />
        <KpiCard label="Ready-To-Purchase" value={statusCounts.readyToBuy} sub="Immediate follow-up" />
      </section>
      {/* =========================
          Upcoming Appointments (Google Calendar) — Tier 3
         ========================= */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-semibold text-slate-900">Upcoming Appointments</div>
            <div className="text-sm text-slate-600">
              Pulling directly from your connected Google Calendar.
            </div>
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <button
              type="button"
              onClick={connectGoogleCalendar}
              className="px-3 py-2 text-sm rounded-xl border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white"
            >
              {calendarConnected ? 'Google Calendar Connected ✅' : 'Connect your Google Calendar'}
            </button>

            <select
              value={apptRangeDays}
              onChange={(e) => setApptRangeDays(Number(e.target.value) as any)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
            >
              <option value={7}>Next 7 days</option>
              <option value={14}>Next 14 days</option>
              <option value={30}>Next 30 days</option>
            </select>

            <input
              value={apptSearch}
              onChange={(e) => setApptSearch(e.target.value)}
              placeholder="Search name / reason / email..."
              className="w-full md:w-72 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none"
            />

            <button
              onClick={() => loadAppointments(apptRangeDays)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 hover:bg-slate-100"
              type="button"
            >
              Refresh
            </button>

            </div>
        </div>

        <div className="mt-4">
          {apptLoading ? (
            <div className="text-sm text-slate-700">Loading appointments…</div>
          ) : apptError ? (
            <div className="text-sm text-red-600">Error: {apptError}</div>
          ) : filteredCalAppointments.length === 0 ? (
            <div className="text-sm text-slate-600">No appointments found in this range.</div>
          ) : (
            <div className="space-y-2">
              {filteredCalAppointments.map((a: any) => (
  <div key={a.id} className="rounded-xl border border-black/10 bg-white p-3">
    <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
      <div className="text-sm font-semibold text-slate-900">{a.title}</div>
      <div className="text-xs text-slate-600">
        {(() => {
          const f = formatApptRange(String(a.start || ""), String(a.end || ""), String(a.timeZone || "America/Phoenix"));
          return (
            <span>
              <span className="font-medium">{f.dateLabel}</span>
              <span className="mx-2 text-slate-400">•</span>
              <span>{f.timeLabel}</span>
              <span className="ml-2 text-slate-500">({f.tz})</span>
            </span>
          );
        })()}
      </div>
    </div>

    {(() => {
      const info = parsePatientInfoFromDescription(a.description || "");
      const displayName = info.name || a.title || "Appointment";

      const phone =
        extractPhone(info.phone || "") ||
        extractPhone(a.description || "") ||
        extractPhone(a.title || "") ||
        extractPhone(a.location || "") ||
        null;

      const email =
        extractEmail(info.email || "") ||
        (a.attendees || []).map((x: any) => x.email).find(Boolean) ||
        extractEmail(a.description || "") ||
        null;

      const showName = displayName && displayName !== (a.title || "");

      return (
        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          {showName ? (
            <div className="text-sm font-semibold text-slate-900">{displayName}</div>
          ) : (
            <div className="text-sm font-semibold text-slate-900">{a.title}</div>
          )}

          {(phone || email) ? (
            <div className="mt-1 space-y-0.5 text-xs text-slate-600">
              {phone ? <div className="text-slate-700">{formatUSPhone(phone)}</div> : null}
              {email ? <div className="text-slate-600 underline underline-offset-2">{email}</div> : null}
            </div>
          ) : null}

          {info.notes ? (
            <div className="mt-2 line-clamp-2 text-xs text-slate-500 whitespace-pre-wrap">{info.notes}</div>
          ) : null}
        </div>
      );
    })()}

    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <button
        type="button"
        className="rounded-xl border border-black/10 bg-black/5 px-3 py-2 text-sm text-slate-900 hover:bg-black/10"
        onClick={() => {
          const info = parsePatientInfoFromDescription(a.description || "");
          const name = info.name || a.title || "Appointment";

          const phone =
            extractPhone(info.phone || "") ||
            extractPhone(a.description || "") ||
            extractPhone(a.title || "") ||
            extractPhone(a.location || "") ||
            null;

          const email =
            extractEmail(info.email || "") ||
            (a.attendees || []).map((x: any) => x.email).find(Boolean) ||
            extractEmail(a.description || "") ||
            null;

          setSingleLead({
            id: "appt-" + String(a.id),
            name,
            email: email || "",
            phone: phone ? String(phone) : "",
            smsOptOut: false,
          } as any);
          setSingleMode("call");
        }}
      >
        AI Callout
      </button>

      <button
        type="button"
        className="rounded-xl border border-black/10 bg-black/5 px-3 py-2 text-sm text-slate-900 hover:bg-black/10"
        onClick={() => {
          const info = parsePatientInfoFromDescription(a.description || "");
          const name = info.name || a.title || "Appointment";

          const phone =
            extractPhone(info.phone || "") ||
            extractPhone(a.description || "") ||
            extractPhone(a.title || "") ||
            extractPhone(a.location || "") ||
            null;

          const email =
            extractEmail(info.email || "") ||
            (a.attendees || []).map((x: any) => x.email).find(Boolean) ||
            extractEmail(a.description || "") ||
            null;

          if (!phone) return alert("No phone number found for this appointment.");

          const startISO =
            (a as any)?.startISO ||
            (a as any)?.start?.dateTime ||
            (a as any)?.start?.date ||
            null;

          const offsetMinutes = startISO
            ? Math.max(-9999, Math.min(9999, Math.round((new Date(String(startISO)).getTime() - Date.now()) / 60000)))
            : null;

          openSmsComposer(
            {
              id: "appt-" + String(a.id),
              name,
              email: email || "",
              phone: String(phone),
              smsOptOut: false,
            } as any,
            {
              box: "appointments",
              intent: "appointment confirmation",
              appointmentTitle: (a as any)?.title || name || "Appointment",
              appointmentStartISO: startISO,
              offsetMinutes,
            }
          );
}}
      >
        SMS
      </button>

      <button
        type="button"
        className="rounded-xl border border-black/10 bg-black/5 px-3 py-2 text-sm text-slate-900 hover:bg-black/10"
        onClick={() => {
          const info = parsePatientInfoFromDescription(a.description || "");
          const name = info.name || a.title || "Appointment";

          const phone =
            extractPhone(info.phone || "") ||
            extractPhone(a.description || "") ||
            extractPhone(a.title || "") ||
            extractPhone(a.location || "") ||
            null;

          const email =
            extractEmail(info.email || "") ||
            (a.attendees || []).map((x: any) => x.email).find(Boolean) ||
            extractEmail(a.description || "") ||
            null;

          setSingleLead({
            id: "appt-" + String(a.id),
            name,
            email: email || "",
            phone: phone ? String(phone) : "",
            smsOptOut: false,
          } as any);
          setSingleMode("email");
        }}
      >
        Email
      </button>

      <button
        type="button"
        className="rounded-xl border border-black/10 bg-black/5 px-3 py-2 text-sm text-slate-900 hover:bg-black/10"
        onClick={() => {
          const info = parsePatientInfoFromDescription(a.description || "");
          const displayName = info.name || a.title || "Appointment";

          const phone =
            extractPhone(info.phone || "") ||
            extractPhone(a.description || "") ||
            extractPhone(a.title || "") ||
            extractPhone(a.location || "") ||
            null;

          const email =
            extractEmail(info.email || "") ||
            (a.attendees || []).map((x: any) => x.email).find(Boolean) ||
            extractEmail(a.description || "") ||
            null;

          // Prefill Tier 3 appointment modal
          setApptPatientName(String(displayName || ""));
          setApptPatientPhone(phone ? String(phone) : "");
          setApptPatientEmail(email ? String(email) : "");
          setApptTitle(String(a.title || "Appointment"));
          setApptDescription(String(info.notes || ""));
          setApptShowTime(true);
          setApptStart(String(a.start || ""));
          setApptEnd(String(a.end || ""));
          setApptTimeZone(String(a.timeZone || "America/Phoenix"));
          setShowApptModal(true);
        }}
      >
        Reschedule
      </button>

      <button
        type="button"
        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 hover:bg-red-100"
        onClick={async () => {
          const ok = confirm("Cancel this appointment? This will remove it from Google Calendar.");
          if (!ok) return;
          try {
            const res = await fetch("/api/workforce/calendar/events/delete?context=business", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ eventId: a.id }),
            });
            const data = await res.json().catch(() => ({}));
            if (!data?.ok) throw new Error(data?.error || "Cancel failed");
            await loadAppointments(apptRangeDays);
            alert("Appointment cancelled ✅");
          } catch (e: any) {
            alert(e?.message || "Cancel failed");
          }
        }}
      >
        Cancel
      </button>
    </div>
  </div>
))}
            </div>
          )}
        </div>
      </div>


      {/* Scoring + Conversion */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
          <h2 className="text-xl font-semibold mb-2">Lead Scoring (0–100) — How It Works</h2>
          <p className="text-sm text-slate-800 mb-3">
            Each lead gets a score from 0–100 based on intent, engagement, and quality so you can prioritize your time.
          </p>
          <ul className="text-xs text-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-1">
            <li>+40 · Buying intent (asks to book, sign up, or move forward)</li>
            <li>+20 · Strong engagement on call or email</li>
            <li>+10 · Clear and valid contact info</li>
            <li>+10 · Good industry / service fit</li>
            <li>+20 · Positive responses and follow-ups</li>
          </ul>
          <div className="mt-4">
            <p className="text-xs text-slate-600 mb-1">Average Lead Score (last 30 days)</p>
            <ScoreBar score={analytics.avgScore} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
          <h2 className="text-sm font-semibold mb-2 text-slate-800">Conversion Metrics</h2>
          <div className="space-y-2 text-xs text-slate-800">
            <MetricRow label="Lead → Warm" value={warmConversion} suffix="%" />
            <MetricRow label="Lead → Hot / Ready" value={hotConversion} suffix="%" />
            <MetricRow label="Average Lead Score" value={Math.round(avgScore)} suffix="/ 100" />
          </div>
          <p className="text-[10px] text-slate-900 mt-3">
            Deeper metrics like call duration and response time can be layered in as we track more fields in the pipeline.
          </p>
        </div>
      </section>

      {/* Funnel + Sources + Insights */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
          <h2 className="text-sm font-semibold mb-2 text-slate-800">Lead Funnel Overview</h2>
          <p className="text-xs text-slate-600 mb-3">Visual snapshot of where your leads sit in the pipeline.</p>
          <FunnelBar label="Cold" value={statusCounts.cold} total={totalLeads} colorClass="bg-white" />
          <FunnelBar label="Warm" value={statusCounts.warm} total={totalLeads} colorClass="bg-amber-500" />
          <FunnelBar label="Hot" value={statusCounts.hot} total={totalLeads} colorClass="bg-orange-500" />
          <FunnelBar label="Ready-To-Buy" value={statusCounts.readyToBuy} total={totalLeads} colorClass="bg-emerald-500" />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
          <h2 className="text-sm font-semibold mb-2 text-slate-800">Lead Source Performance</h2>
          <p className="text-xs text-slate-600 mb-3">Which channels are actually producing leads.</p>
          {Object.keys(sourceCounts).length === 0 ? (
            <p className="text-xs text-slate-600">No source data yet.</p>
          ) : (
            <div className="space-y-2">
              {Object.entries(sourceCounts).map(([src, count]) => (
                <SourceBar key={src} label={src.replace(/-/g, " ")} value={count} total={totalLeads} />
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
          <h2 className="text-sm font-semibold mb-2 text-slate-800">AI Insights & Opportunity Alerts</h2>
          <div className="whitespace-pre-line text-xs text-slate-800">
            {insights || "No insights yet. As calls and emails come in, Workforce will generate daily and weekly insights here."}
          </div>
        </div>
      </section>

      {/* Highlights */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <LeadHighlightList
          title="🟥 Hot Leads (Top Priority)"
          description="Leads showing high interest and intent."
          leads={hotLeads}
          onViewTranscript={openTranscript}
          onAiEmail={(lead) => openSingleAction(lead, "email")}
          onAiCall={(lead) => openSingleAction(lead, "call")}
        />
        <LeadHighlightList
          title="🟧 Warm Leads (Needs Nurture)"
          description="Interested but not fully committed yet."
          leads={warmLeads}
          onViewTranscript={openTranscript}
          onAiEmail={(lead) => openSingleAction(lead, "email")}
          onAiCall={(lead) => openSingleAction(lead, "call")}
        />
        <LeadHighlightList
          title="🟩 Ready-To-Purchase (Immediate Opportunity)"
          description="These are closest to closing — follow up ASAP."
          leads={readyLeads}
          onViewTranscript={openTranscript}
          onAiEmail={(lead) => openSingleAction(lead, "email")}
          onAiCall={(lead) => openSingleAction(lead, "call")}
        />
      </section>

      {/* Followups */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
        <h2 className="text-lg font-semibold mb-2">Suggested Follow-Ups (AI)</h2>
        <p className="text-xs text-slate-600 mb-4">
          Workforce picks a short list of leads to call, email, or re-engage based on score, status, and recent activity.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FollowupColumn
            title="📞 Call"
            items={(followups?.call ?? []).filter((i) => !dismissedFollowups[`call:${i.leadId}`])}
            mode="call"
            onCall={handleCallLead}
            callStatus={callStatus}
          />
          <FollowupColumn
            title="✉️ Email"
            items={(followups?.email ?? []).filter((i) => !dismissedFollowups[`email:${i.leadId}`])}
            mode="email"
            onReviewEmail={(item) => handleReviewFollowupEmail(item)}
            onClear={(item) => dismissFollowup("email", item.leadId)}
            emailStatus={emailStatus}
          />
          <FollowupColumn
            title="🔁 Re-Engage"
            items={(followups?.reengage ?? []).filter((i) => !dismissedFollowups[`reengage:${i.leadId}`])}
            mode="reengage"
            showBulk={true}
            onBulkClick={() =>
              openBulkMode(
                "reengage",
                (followups?.reengage ?? []).filter((i) => !!i.email).map((i) => i.leadId)
              )
            }
          />
        </div>
      </section>

      <PendingRepliesSection />

      {/* Search + Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold">Lead Search & Filters</h2>
            <p className="text-xs text-slate-600">Slice and dice the lead list by name, email, status, and score.</p>
            {selectedLeadIds.length > 0 && (
              <p className="text-[11px] text-emerald-400 mt-1">{selectedLeadIds.length} lead(s) selected for bulk actions.</p>
            )}
          </div>

          <div className="flex flex-col gap-2 items-start md:items-end">
            <div className="flex flex-wrap gap-2 text-xs">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, source..."
                className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 outline-none placeholder:text-slate-600 text-xs"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | LeadStatus)}
                className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
              >
                <option value="all">All statuses</option>
                <option value="cold">Cold</option>
                <option value="warm">Warm</option>
                <option value="hot">Hot</option>
                <option value="readyToBuy">Ready-To-Buy</option>
              </select>
              <div className="flex items-center gap-1">
                <span className="text-slate-600">Min Score</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={minScore}
                  onChange={(e) => setMinScore(Number(e.target.value) || 0)}
                  className="w-16 px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              <button
                type="button"
                onClick={selectAllFiltered}
                className="px-2 py-1 rounded-full border border-slate-300 bg-white hover:bg-slate-50"
                disabled={!filteredLeads.length}
              >
                Select All Filtered
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="px-2 py-1 rounded-full border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40"
                disabled={!selectedLeadIds.length}
              >
                Clear Selection
              </button>
<button
                type="button"
                onClick={() => openBulkMode("promo", leads.map((l) => l.id))}
                className="px-2 py-1 rounded-full border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white"
                disabled={!leads.length}
              >
                Send Bulk Email to All Leads
              </button>
            </div>
          </div>
        </div>

        <div className="max-h-96 overflow-auto pr-2 space-y-2 text-xs">
          {filteredLeads.length === 0 && <p className="text-slate-600">No leads match your filters yet.</p>}

          {filteredLeads.map((lead) => (
            <div key={lead.id} className="border border-slate-200 rounded-xl p-3 bg-white flex flex-col gap-1">
              <div className="flex justify-between items-start gap-2">
                <div className="flex-1">
                  <div className="flex justify-between">
                    <span className="font-medium">{lead.name || lead.email || "Unnamed Lead"}</span>
                    <span className="text-slate-600">Score: {lead.leadScore ?? 0}</span>
                  </div>
                  <div className="text-slate-600">
                    {lead.email && <span>{lead.email}</span>}
                    {lead.phone && <span> · {lead.phone}</span>}
                  </div>
                  <div className="text-slate-900">
                    Status: {lead.leadStatus ?? "cold"}
                    {lead.smsOptOut && (
                      <span className="ml-2 px-2 py-0.5 text-[10px] rounded-full bg-rose-700 text-white">
                        Opted Out
                      </span>
                    )}{" "}
                    · Source: {lead.source ?? "unknown"} · Last: {lead.lastContactType ?? "unknown"}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <input type="checkbox" className="h-4 w-4" checked={isLeadSelected(lead.id)} onChange={() => toggleLeadSelected(lead.id)} />
                  <span className="text-[10px] text-slate-900">Select</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-2 text-[11px]">
                <button type="button" onClick={() => openEditLead(lead)} className="px-2 py-0.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50">
                  Edit Lead
                </button>
                <button
                  type="button"
                  onClick={() => openDeleteLead(lead)}
                  className="px-2 py-0.5 rounded-full bg-rose-200 hover:bg-rose-300 text-slate-900 border border-rose-300 text-[11px] font-semibold"
                >
                  Delete Lead
                </button>

                {lead.email && (
                  <button
                    type="button"
                    onClick={() => openSingleAction(lead, "email")}
                    className="px-2 py-0.5 rounded-full bg-sky-200 hover:bg-sky-300 text-slate-900 border border-sky-300 text-[11px] font-semibold"
                  >
                    AI Email
                  </button>
                )}

                {lead.phone && (
                  <button
                    type="button"
                    onClick={() => openSingleAction(lead, "call")}
                    className="px-2 py-0.5 rounded-full bg-sky-200 hover:bg-sky-300 text-slate-900 border border-sky-300 text-[11px] font-semibold"
                  >
                    AI Call
                  </button>
                )}

                {lead.phone && callStatus[lead.id] === "called" && <span className="text-emerald-400 text-[11px] ml-1">Call Sent</span>}

                {lead.phone && (
                  <button
                    type="button"
                    disabled={!!lead.smsOptOut}
                    onClick={() => !lead.smsOptOut && openSmsComposer(lead)}
                    className="px-2 py-0.5 rounded-full border border-amber-300 bg-amber-300 hover:bg-amber-400 text-slate-900 font-semibold disabled:opacity-40"
                  >
                    Send SMS
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Import Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl max-h-[80vh] rounded-3xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-white">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-sky-500">Import Assistant</p>
                <h3 className="text-sm font-semibold text-slate-900">How to Export Contacts & Import Leads into Workforce</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="px-5 py-4 text-xs text-slate-800">
              <div className="max-h-[60vh] overflow-y-auto pr-2 space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-sky-600 font-semibold">Goal</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">Get your contacts into Workforce as Leads</p>
                  <p className="mt-2 text-xs text-slate-700">
                    Workforce imports leads from a <span className="font-semibold">CSV file</span>.
                    Export your contacts (Google / Outlook / iPhone / CRM), then upload using{" "}
                    <span className="font-semibold">Import Leads (CSV)</span>.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">Step 1</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">What your CSV should contain</h4>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-700">
                    <li><span className="font-semibold">name</span> (recommended)</li>
                    <li><span className="font-semibold">email</span> (recommended — if you have it)</li>
                    <li><span className="font-semibold">phone</span> (recommended — if you have it)</li>
                    <li><span className="font-semibold">source</span> (optional — e.g. google, outlook, website, event)</li>
                    <li><span className="font-semibold">notes</span> (optional — any extra context)</li>
                  </ul>
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800 whitespace-pre-wrap">
name,email,phone,source,notes
John Smith,john@email.com,4805551212,google,Met at networking event
                  </div>
                  <p className="mt-2 text-[11px] text-slate-600">
                    Tip: If your CSV has a <span className="font-mono">source</span> column, we keep it; otherwise we tag imported leads as{" "}
                    <span className="font-mono">import:csv</span>.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">Google Contacts</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">Export contacts from Google</h4>
                  <ol className="mt-2 list-decimal pl-5 space-y-1 text-xs text-slate-700">
                    <li>Open <span className="font-semibold">Google Contacts</span>.</li>
                    <li>Select the contacts you want (or select all).</li>
                    <li>Click <span className="font-semibold">Export</span>.</li>
                    <li>Choose <span className="font-semibold">Google CSV</span> (Outlook CSV also works).</li>
                    <li>Upload here using <span className="font-semibold">Import Leads (CSV)</span>.</li>
                  </ol>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">Gmail / Email Lists</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">If leads are only in your inbox</h4>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-700">
                    <li>Best path: add people to <span className="font-semibold">Contacts</span>, then export contacts.</li>
                    <li>If you have a newsletter/email platform export, download CSV and import here.</li>
                    <li>If you only have raw emails, create a simple CSV with <span className="font-semibold">email</span> + optional <span className="font-semibold">name</span>.</li>
                  </ul>
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800 whitespace-pre-wrap">
email,name
lead1@email.com,Lead One
lead2@email.com,
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">Outlook / Microsoft</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">Export contacts from Outlook</h4>
                  <ol className="mt-2 list-decimal pl-5 space-y-1 text-xs text-slate-700">
                    <li>Open Outlook and go to <span className="font-semibold">People / Contacts</span>.</li>
                    <li>Choose <span className="font-semibold">Manage</span> → <span className="font-semibold">Export contacts</span>.</li>
                    <li>Export as CSV and import here.</li>
                  </ol>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">iPhone / iCloud</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">Export contacts from Apple</h4>
                  <ol className="mt-2 list-decimal pl-5 space-y-1 text-xs text-slate-700">
                    <li>Go to iCloud Contacts on a computer.</li>
                    <li>Export contacts (often as vCard).</li>
                    <li>Convert vCard to CSV, then import here.</li>
                  </ol>
                  <p className="mt-2 text-[11px] text-slate-600">
                    If your iPhone contacts sync to Google, exporting from Google Contacts is easiest.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">CRM Exports</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">Export from a CRM (HubSpot, GHL, etc.)</h4>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-700">
                    <li>Export contacts/leads as CSV.</li>
                    <li>Keep: <span className="font-semibold">name</span>, <span className="font-semibold">email</span>, <span className="font-semibold">phone</span>.</li>
                    <li>Optional: <span className="font-semibold">source</span>, <span className="font-semibold">notes</span>.</li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">Common Fixes</p>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900">If the import looks wrong</h4>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-700">
                    <li>Remove empty rows at the bottom of the CSV.</li>
                    <li>Make sure the first row is headers.</li>
                    <li>Phones: digits only works best (e.g. 4805551212).</li>
                    <li>If headers look like “Email 1 - Value”, rename to <span className="font-semibold">email</span>.</li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-sky-50 p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-sky-700 font-semibold">Pro Tip</p>
                  <p className="mt-1 text-xs text-slate-800">
                    Start with a small test import (10–20 contacts). Confirm they look right, then import the full list.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  className="px-3 py-1.5 text-xs rounded-full bg-sky-600 hover:bg-sky-700 text-white"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transcript Modal */}
      {transcriptLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl max-h-[80vh] rounded-2xl border border-slate-300 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] p-5 overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-sky-400">Call Transcript</p>
                <h3 className="text-sm font-semibold text-slate-900">
                  {transcriptLead.name || transcriptLead.email || "Lead Transcript"}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeTranscriptModal}
                className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            {transcriptLead.phone && <p className="text-[11px] text-slate-600">Phone: {transcriptLead.phone}</p>}

            <div className="border border-slate-200 rounded-xl bg-white p-3 text-xs text-slate-900 whitespace-pre-wrap font-mono max-h-[55vh] overflow-auto">
              {transcriptLoading ? "Loading transcript..." : transcriptText || "No transcript available."}
            </div>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      
      {/* NEW APPOINTMENT MODAL (Tier 3) */}
      <OfficeNewAppointmentModalAny
        open={showApptModal}
        onClose={() => setShowApptModal(false)}
        creating={apptCreating}
        patientName={apptPatientName}
        setPatientName={setApptPatientName}
        patientPhone={apptPatientPhone}
        setPatientPhone={setApptPatientPhone}
        patientEmail={apptPatientEmail}
        setPatientEmail={setApptPatientEmail}
        title={apptTitle}
        setTitle={setApptTitle}
        description={apptDescription}
        setDescription={setApptDescription}
        showTime={apptShowTime}
        setShowTime={setApptShowTime}
        start={apptStart}
        setStart={setApptStart}
        end={apptEnd}
        setEnd={setApptEnd}
        timeZone={apptTimeZone}
        setTimeZone={setApptTimeZone}
        onSubmit={submitAppointmentTier3}
      />



      {/* ADD LEAD MODAL (Tier 3) */}
      {showAddLeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-slate-500">
                  Infinity AI Workforce
                </div>
                <div className="mt-1 text-lg font-semibold text-slate-900">
                  Add Lead
                </div>
              </div>
              <button
                onClick={() => setShowAddLeadModal(false)}
                className="rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="px-5 py-4 space-y-3">
              {addLeadError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {addLeadError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-medium text-slate-700 mb-1">Name</div>
                  <input
                    value={addLeadName}
                    onChange={(e) => setAddLeadName(e.target.value)}
                    placeholder="John Smith"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-200"
                  />
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-700 mb-1">Phone</div>
                  <input
                    value={addLeadPhone}
                    onChange={(e) => setAddLeadPhone(e.target.value)}
                    placeholder="4805551212"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-200"
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1">Email</div>
                <input
                  value={addLeadEmail}
                  onChange={(e) => setAddLeadEmail(e.target.value)}
                  placeholder="john@email.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1">Notes</div>
                <textarea
                  value={addLeadNotes}
                  onChange={(e) => setAddLeadNotes(e.target.value)}
                  placeholder="Optional notes…"
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-200">
              <button
                onClick={() => setShowAddLeadModal(false)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm text-slate-900"
                disabled={addLeadSaving}
              >
                Cancel
              </button>
              <button
                onClick={submitAddLead}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium shadow-sm disabled:opacity-60"
                disabled={addLeadSaving}
              >
                {addLeadSaving ? "Saving…" : "Add Lead"}
              </button>
            </div>
          </div>
        </div>
      )}

            {/* FEEDBACK MODAL */}
            {showFeedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-slate-300 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] p-5 overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-400">Beta Feedback</p>
                <h3 className="text-sm font-semibold text-slate-900">Help Us Improve Infinity AI Workforce</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFeedbackModal(false)}
                className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Your Feedback</label>
                <textarea
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 min-h-[120px]"
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Your Email (optional)</label>
                <input
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                  value={feedbackContact}
                  onChange={(e) => setFeedbackContact(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFeedbackModal(false)}
                className="px-3 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs"
                disabled={feedbackSending}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitFeedback}
                className="px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-xs text-white disabled:opacity-50"
                disabled={feedbackSending}
              >
                {feedbackSending ? "Sending..." : "Send Feedback"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteLeadId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-700/70 bg-white shadow-[0_0_40px_rgba(127,29,29,0.8)] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-rose-200">Delete Lead & Related Data?</h3>
            <p className="text-xs text-slate-800">
              You&apos;re about to permanently delete <span className="font-semibold">{deleteLeadName}</span>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeDeleteModal} className="px-3 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDeleteLead} className="px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-xs text-white">
                Yes, Delete Lead
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && editLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-slate-300 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] p-5 overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Edit Lead</h3>
              <button type="button" onClick={closeEditModal} className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Name</label>
                <input
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                  value={editLead.name ?? ""}
                  onChange={(e) => setEditLead({ ...editLead, name: e.target.value || null })}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Email</label>
                <input
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                  value={editLead.email ?? ""}
                  onChange={(e) => setEditLead({ ...editLead, email: e.target.value || null })}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Phone</label>
                <input
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                  value={editLead.phone ?? ""}
                  onChange={(e) => setEditLead({ ...editLead, phone: e.target.value || null })}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Source</label>
                <input
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                  value={editLead.source ?? ""}
                  onChange={(e) => setEditLead({ ...editLead, source: e.target.value || null })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-slate-700">Lead Status</label>
                  <select
                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                    value={editLead.leadStatus ?? "cold"}
                    onChange={(e) => setEditLead({ ...editLead, leadStatus: (e.target.value as LeadStatus) || null })}
                  >
                    <option value="cold">Cold</option>
                    <option value="warm">Warm</option>
                    <option value="hot">Hot</option>
                    <option value="readyToBuy">Ready-To-Buy</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-slate-700">Lead Score (0–100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                    value={editLead.leadScore ?? 0}
                    onChange={(e) => setEditLead({ ...editLead, leadScore: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeEditModal} className="px-3 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs">
                Cancel
              </button>
              <button type="button" onClick={handleSaveEditLead} className="px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-xs text-white">
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single-lead Modal */}
      {singleLead && singleMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-slate-300 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] p-5 overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {singleMode === "email" ? "AI Email" : "AI Call"} — {singleLead.name || singleLead.email || "Lead"}
              </h3>
              <button type="button" onClick={closeSingleModal} className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">
                  {singleMode === "email" ? "What kind of email is this?" : "What kind of call is this?"}
                </label>
                <select
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                  value={singleTemplate}
                  onChange={(e) => setSingleTemplate(e.target.value as any)}
                >
                  {singleMode === "email" ? (
                    <>
                      <option value="checkin">Check-in / Touch Base</option>
                      <option value="update">Update / What&apos;s New With Us</option>
                      <option value="schedule">Schedule / Confirm Appointment</option>
                    </>
                  ) : (
                    <>
                      <option value="appointment_reminder">Appointment Reminder</option>
                      <option value="appointment_confirmation">Appointment Confirmation</option>
                      <option value="reschedule_request">Reschedule Request</option>
                      <option value="missed_appointment_followup">Missed Appointment Follow-Up</option>
                      <option value="missed_call_voicemail_followup">Missed Call / Voicemail Follow-Up</option>
                      <option value="paperwork_intake">Paperwork / Intake</option>
                      <option value="billing_insurance_questions">Billing / Insurance Questions</option>
                      <option value="review_request">Review Request</option>
                      <option value="general_followup">General Follow-Up</option>
                      <option value="checkin">Quick Check-In</option>
                      <option value="update">Share Update / Next Steps</option>
                    </>
                  )}
                </select>
              </div>

              {singleMode === "email" ? (
                <div className="flex flex-col gap-1">
                  <label className="text-slate-700">Extra Guidance (optional)</label>
                  <textarea
                    placeholder="Example: Make it short, confident, and ask for a quick call tomorrow."
                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 min-h-[80px]"
                    value={singleInstructions}
                    onChange={(e) => setSingleInstructions(e.target.value)}
                  />
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-slate-700">Extra Guidance (optional)</label>
                    <div className="flex gap-2">
                      <textarea
                        placeholder="Example: Make it short, confident, and ask for a quick call tomorrow."
                        className="flex-1 px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 min-h-[80px]"
                        value={singleInstructions}
                        onChange={(e) => setSingleInstructions(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={generateSingleCallScript}
                        disabled={singleCallGenerating || !singleLead}
                        className="shrink-0 px-4 py-2 rounded-xl border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
                      >
                        {singleCallGenerating ? "Generating..." : "Generate"}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-slate-700">Call Script (editable)</label>
                    <textarea
                      placeholder="Generate a script above, or type your own..."
                      className="px-2 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 min-h-[140px] max-h-[40vh] overflow-auto"
                      value={singleCallScript}
                      onChange={(e) => setSingleCallScript(e.target.value)}
                    />
                    <p className="text-[11px] text-slate-600">
                      Tip: Generate first, then tweak tone/length before confirming the call.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeSingleModal} className="px-3 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs" disabled={singleProcessing}>
                Cancel
              </button>
              <button type="button" onClick={handleSingleConfirm} className="px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-xs text-white disabled:opacity-50" disabled={singleProcessing}>
                {singleProcessing ? "Working..." : singleMode === "email" ? "Continue to Email" : "Confirm Call Intent"}
              </button>
            </div>
          </div>
        </div>
      )}

      
      {/* SMS Composer Modal */}
      {smsLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-slate-300 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] p-5 overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-amber-600">SMS Composer</p>
                <h3 className="text-sm font-semibold text-slate-900">
                  Text — {smsLead.name || smsLead.email || smsLead.phone || "Lead"}
                </h3>
                {smsLead.phone ? <p className="text-[11px] text-slate-600 mt-1">To: {smsLead.phone}</p> : null}
              </div>
              <button
                type="button"
                onClick={closeSmsComposer}
                className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            {smsSendStatus ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {smsSendStatus}
              </div>
            ) : null}

            <div className="space-y-2 text-xs">
              <label className="text-slate-700">Message</label>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2">
                <div className="md:col-span-1">
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-slate-500 font-semibold mb-1">Mode</label>
                  <select
                    value={smsMode}
                    onChange={(e) => setSmsMode(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    <option value="appointment_confirm">Appointment Confirmation</option>
                    <option value="appointment_reminder">Appointment Reminder</option>
                    <option value="reschedule">Reschedule Request</option>
                    <option value="running_late">Late / Running Behind</option>
                    <option value="previsit_instructions">Pre-Visit Instructions</option>
                    <option value="postvisit_followup">Post-Visit Follow-Up</option>

                    <option value="touch_base">Touching Base</option>
                    <option value="quote_followup">Quote Follow-Up</option>
                    <option value="next_steps_link">Next Steps / Link Share</option>
                    <option value="still_interested">Still Interested? Nudge</option>
                    <option value="referral_request">Referral Request</option>
                    <option value="review_request">Review Request</option>

                    <option value="special_offer">Special Offer / Promo</option>
                    <option value="limited_time_deal">Limited-Time Deal</option>
                    <option value="new_service_announcement">New Service / Product Announcement</option>
                    <option value="reengagement">Re-Engagement</option>

                    <option value="payment_reminder">Payment Reminder / Invoice Link</option>
                    <option value="faq_quick_reply">Quick FAQ Reply</option>
                  </select>
                  {smsCtx?.box === "appointments" ? (
                    <div className="mt-1 text-[11px] text-slate-500">
                      Appointment: {smsCtx?.appointmentTitle || "Appointment"}
                      {typeof smsCtx?.offsetMinutes === "number" ? ` • ${smsCtx.offsetMinutes} min` : ""}
                    </div>
                  ) : null}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[10px] uppercase tracking-[0.18em] text-slate-500 font-semibold mb-1">Extra Guidance (optional)</label>
                  <div className="flex gap-2">
                    <input
                      value={smsExtraGuidance}
                      onChange={(e) => setSmsExtraGuidance(e.target.value)}
                      placeholder="e.g., Mention parking instructions, ask to reply YES"
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => smsLead && regenerateBusinessSms(smsLead as any)}
                      disabled={smsGenerating || !smsLead}
                      className="shrink-0 px-4 py-2 rounded-xl border border-sky-700 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
                    >
                      {smsGenerating ? "Generating..." : "Generate"}
                    </button>
                  </div>
                </div>
              </div>


              <textarea
                className="w-full px-2 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 min-h-[140px] max-h-[45vh] overflow-auto"
                value={smsBody}
                onChange={(e) => setSmsBody(e.target.value)}
              />
              <p className="text-[11px] text-slate-600">
                Tip: Keep it short. "STOP" opt-out language is included by default.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeSmsComposer}
                className="px-3 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs"
                disabled={smsSending}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={sendSmsFromComposer}
                className="px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-500 text-xs text-slate-900 font-semibold disabled:opacity-50"
                disabled={smsSending || !smsBody.trim()}
              >
                {smsSending ? "Sending..." : "Send SMS"}
              </button>
            </div>
          </div>
        </div>
      )}

{/* Bulk Email Modal */}
      {bulkMode !== "none" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[80vh] rounded-2xl border border-slate-300 bg-white shadow-[0_0_40px_rgba(15,23,42,0.9)] p-5 overflow-hidden space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{bulkTitle}</h3>
              <button type="button" onClick={closeBulkModal} className="h-7 w-7 rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center justify-center text-xs">
                ✕
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl p-3 bg-white text-xs space-y-2 max-h-40 overflow-auto">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-slate-800">Recipients</span>
                <label className="flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={allBulkSelected} onChange={toggleBulkSelectAll} className="h-3 w-3" />
                  <span>Select All</span>
                </label>
              </div>

              {bulkLeads.map((lead: any) => (
                <label key={lead.id} className="flex items-center justify-between gap-2 cursor-pointer">
                  <div className="flex flex-col">
                    <span className="text-slate-900">{lead.name || lead.email || "Unnamed Lead"}</span>
                    <span className="text-[11px] text-slate-600">{lead.email || "No email on file"}</span>
                  </div>
                  <input type="checkbox" className="h-3 w-3" checked={bulkSelectedIds.includes(lead.id)} onChange={() => toggleBulkLead(lead.id)} />
                </label>
              ))}
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-slate-700">AI Template</label>
                  <select
                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                    value={bulkTemplate}
                    onChange={(e) => setBulkTemplate(e.target.value as "checkin" | "offer" | "update")}
                  >
                    <option value="checkin">Check-in / Touch Base</option>
                    <option value="offer">Special Offer / Promo</option>
                    <option value="update">Update / What&apos;s New With Us</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-slate-700">Extra Guidance (optional)</label>
                  <input
                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900"
                    value={bulkPromptNote}
                    onChange={(e) => setBulkPromptNote(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateBulkEmail}
                className="px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-xs text-white disabled:opacity-50"
                disabled={bulkGenerating || !bulkSelectedIds.length}
              >
                {bulkGenerating ? "Generating with AI..." : "Generate with AI"}
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Subject</label>
                <input className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900" value={bulkSubject} onChange={(e) => setBulkSubject(e.target.value)} />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-slate-700">Email Body</label>
                <textarea className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-900 min-h-[160px]" value={bulkBody} onChange={(e) => setBulkBody(e.target.value)} />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeBulkModal} className="px-3 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs" disabled={bulkSending}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkSend}
                className="px-3 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-xs text-white disabled:opacity-50"
                disabled={bulkSending || !bulkSelectedIds.length}
              >
                {bulkSending ? "Sending..." : "Send Email"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* === Helpers === */

function KpiCard({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-lg flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-slate-600">{label}</span>
      <span className="text-2xl font-semibold text-slate-900">{value ?? 0}</span>
      {sub && <span className="text-[11px] text-slate-900">{sub}</span>}
    </div>
  );
}

function MetricRow({ label, value, suffix }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="flex justify-between items-center">
      <span>{label}</span>
      <span className="text-slate-900 font-semibold">
        {Number.isFinite(value) ? value.toFixed(1) : "-"}
        {suffix}
      </span>
    </div>
  );
}

function FunnelBar({
  label,
  value,
  total,
  colorClass,
}: {
  label: string;
  value: number;
  total: number;
  colorClass: string;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const width = total > 0 ? (value / total) * 100 : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-700">
        <span className="font-medium">{label}</span>
        <span className="text-slate-500">
          {value} <span className="text-slate-400">({pct}%)</span>
        </span>
      </div>

      {/* Track (holder) */}
      <div className="h-3 w-full rounded-full bg-slate-200/80 border border-slate-300 overflow-hidden shadow-inner">
        {/* Fill */}
        <div
          className={`h-full rounded-full ${colorClass}`}
          style={{ width: `${Math.max(0, Math.min(100, width))}%`, minWidth: value > 0 ? 10 : 0 }}
        />
      </div>
    </div>
  );
}

function SourceBar({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const width = total > 0 ? (value / total) * 100 : 0;

  // keep your color mapping if you have one; this is a safe default
  const fill =
    pct >= 35 ? "bg-sky-600" :
    pct >= 20 ? "bg-sky-500" :
    "bg-sky-400";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-700">
        <span className="capitalize">{label}</span>
        <span className="text-slate-500">
          {value} <span className="text-slate-400">({pct}%)</span>
        </span>
      </div>

      {/* Track (holder) */}
      <div className="h-2.5 w-full rounded-full bg-slate-200/80 border border-slate-300 overflow-hidden shadow-inner">
        {/* Fill */}
        <div
          className={`h-full rounded-full ${fill}`}
          style={{ width: `${Math.max(0, Math.min(100, width))}%`, minWidth: value > 0 ? 10 : 0 }}
        />
      </div>
    </div>
  );
}

function ScoreBar({ score }: { score: number }) {
  const pctRaw = typeof score === "number" ? score : 0;
  const pct = Math.max(0, Math.min(100, pctRaw));

  const color =
    pct >= 80 ? "bg-emerald-500" :
    pct >= 60 ? "bg-orange-500" :
    pct >= 35 ? "bg-amber-500" :
    "bg-sky-500";

  return (
    <div className="w-full">
      {/* Track (holder) */}
      <div className="h-3 w-full rounded-full bg-slate-200/80 border border-slate-300 overflow-hidden shadow-inner">
        {/* Fill */}
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${pct}%`, minWidth: pct > 0 ? 10 : 0 }}
        />
      </div>

      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-600">
        <span>0</span>
        <span>25</span>
        <span>50</span>
        <span>75</span>
        <span>100</span>
      </div>
    </div>
  );
}

function LeadHighlightList({
  title,
  description,
  leads,
  onViewTranscript,
  onAiEmail,
  onAiCall,
}: {
  title: string;
  description: string;
  leads: Lead[];
  onViewTranscript?: (lead: Lead) => void;
  onAiEmail?: (lead: Lead) => void;
  onAiCall?: (lead: Lead) => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xl">
      <h3 className="text-lg font-semibold mb-1">{title}</h3>
      <p className="text-xs text-slate-600 mb-3">{description}</p>
      {leads.length === 0 ? (
        <p className="text-xs text-slate-900">No leads in this category yet.</p>
      ) : (
        <div className="space-y-2 max-h-80 overflow-auto pr-1 text-xs">
          {leads.map((lead) => (
            <div key={lead.id} className="border border-slate-200 rounded-xl p-3 bg-white flex flex-col gap-1">
              <div className="flex justify-between">
                <span className="font-medium">{lead.name || lead.email || "Unnamed Lead"}</span>
                <span className="text-slate-600">Score: {lead.leadScore ?? 0}</span>
              </div>
              <div className="text-slate-600">
                {lead.email && <span>{lead.email}</span>}
                {lead.phone && <span> · {lead.phone}</span>}
              </div>
              <div className="text-slate-900">
                Source: {lead.source ?? "unknown"} · Status: {lead.leadStatus ?? "cold"} · Last: {lead.lastContactType ?? "unknown"}
              </div>
              <div className="flex flex-wrap gap-2 mt-1 text-[11px]">
                <button className="px-2 py-0.5 rounded-full border border-slate-300 bg-white" onClick={() => onViewTranscript?.(lead)}>
                  View Transcript
                </button>
                <button className="px-2 py-0.5 rounded-full border border-slate-300 bg-white" onClick={() => onAiEmail?.(lead)}>
                  Send AI Email
                </button>
                <button className="px-2 py-0.5 rounded-full border border-slate-300 bg-white" onClick={() => onAiCall?.(lead)}>
                  Call Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FollowupColumn({
  title,
  items,
  mode,
  onCall,
  onReviewEmail,
  onClear,
  showBulk,
  onBulkClick,
  callStatus,
  emailStatus,
}: {
  title: string;
  items: FollowupItem[];
  mode?: "call" | "email" | "reengage";
  onCall?: (leadId: string) => void;
  onReviewEmail?: (item: FollowupItem) => void;
  onClear?: (item: FollowupItem) => void;
  showBulk?: boolean;
  onBulkClick?: () => void;
  callStatus?: Record<string, string>;
  emailStatus?: Record<string, string>;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {showBulk && items.length > 0 && onBulkClick && (
          <button
            type="button"
            onClick={onBulkClick}
            className="px-2 py-0.5 rounded-full border border-emerald-700 bg-sky-600 hover:bg-sky-700 text-white text-[10px] text-emerald-800"
          >
            Bulk Re-Engage
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-900">No suggestions yet.</p>
      ) : (
        <div className="space-y-2 text-xs max-h-64 overflow-auto pr-1">
          {items.map((item, idx) => (
            <div key={`${item.leadId}:${item.reason}:${idx}`} className="border border-slate-200 rounded-xl p-3 bg-white">
              <div className="font-medium mb-1">{item.name || item.email || "Unnamed Lead"}</div>
              <div className="text-slate-600">{item.email || "No email on file"}</div>
              <div className="text-slate-900 mt-1 whitespace-pre-line">{item.reason}</div>

              <div className="flex flex-wrap gap-2 mt-2 text-[11px]">
                {mode === "call" && onCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onCall(item.leadId)}
                      className="px-2 py-0.5 rounded-full border border-emerald-600 bg-sky-600 hover:bg-sky-700 text-white"
                    >
                      Call with AI
                    </button>
                    {callStatus?.[item.leadId] === "called" && <span className="ml-1 text-emerald-400 text-[11px]">Call Sent</span>}
                  </>
                )}

                {mode === "email" && onReviewEmail && item.email && (
                  <>
                    <button
                      type="button"
                      onClick={() => onReviewEmail(item)}
                      className="px-2 py-0.5 rounded-full border border-sky-600 bg-sky-600 hover:bg-sky-700 text-white"
                    >
                      Review + Send
                    </button>

                    <button
                      type="button"
                      onClick={() => onClear?.(item)}
                      className="px-2 py-0.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-900"
                    >
                      Clear
                    </button>

                    {emailStatus?.[item.leadId] === "sent" && (
                      <span className="ml-1 text-emerald-400 text-[11px]">Email Sent</span>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

