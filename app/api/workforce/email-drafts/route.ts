import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import OpenAI from "openai";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

async function requireUserId() {
  const session = await getServerSession(authOptions as any);
  const userId = String((session as any)?.user?.id || "").trim();
  if (!userId) return null;
  return userId;
}


// ========================================
// GET /api/workforce/email-drafts?status=pending
// Optional: ?status=sent or ?status=archived
// ========================================
export async function GET(req: NextRequest) {
  try {
    const userId = await requireUserId();
    if (!userId) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? "pending";

    const drafts = await prisma.emailDraft.findMany({
      where: { status, lead: { userId } },
      include: { lead: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ drafts }, { status: 200 });
  } catch (error) {
    const err = error as any;
    console.error("[GET /api/workforce/email-drafts] Error loading drafts:", error);
    return NextResponse.json({ error: "Failed to load email drafts" }, { status: 500 });
  }
}

// ========================================
// POST /api/workforce/email-drafts
// Accepts: { email|to, subject, text|body, leadId? }
// Creates/links a Lead (by recipient email) and saves EmailDraft
// ========================================
function formatPhonePretty(input: string): string {
  const raw = String(input || "").trim();
  const digits = raw.replace(/\D/g, "");
  const d = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (d.length !== 10) return raw;
  return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;
}

function enforceStandardEmailSignatureText(body: string, businessName: string, businessPhone?: string) {
  const bn = String(businessName || "Infinity AI Workforce").trim() || "Infinity AI Workforce";
  const phoneRaw = String(businessPhone || "").trim();
  const phone = phoneRaw ? formatPhonePretty(phoneRaw) : "";

  // Strip common sign-offs at END (text)
  let stripped = String(body || "").trim();
  stripped = stripped.replace(/\n{0,2}(best regards|best regards,)\b[\s\S]*$/i, "").trim();
  stripped = stripped.replace(/\n{0,2}(regards|regards,|sincerely|sincerely,|thank you|thank you,|thanks|thanks,|talk soon|talk soon,)\b[\s\S]*$/i, "").trim();

  // Strip trailing "The ___ Team" if it survived
  stripped = stripped.replace(/\n{0,2}The\s+[A-Za-z0-9 '&.\-]+Team\s*$/i, "").trim();

  const sigLines: string[] = ["Best regards,", bn];
  if (phone) sigLines.push(phone);

  return (stripped ? stripped + "\n\n" : "") + sigLines.join("\n");
}

export async function POST(req: NextRequest) {
  try {
const body = await req.json().catch(() => ({}));

    
    const saveDraft = body?.saveDraft !== false; // default true
const session = await getServerSession(authOptions);
    const userEmail = String((session as any)?.user?.email || "").trim();
    const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    
    // Business identity (authoritative): pull from the user’s About/Business Profile
    let businessName = "";
    let aboutBusiness = "";
    try {
      // NOTE: adjust model name only if your Prisma schema differs
      const profile = await prisma.workforceProfile.findFirst({
        where: { userEmail },
        orderBy: { updatedAt: "desc" },
      });
      const bn =
        (profile as any)?.businessName ||
        (profile as any)?.officeName ||
        (profile as any)?.companyName ||
        "";
      const ab =
        (profile as any)?.about ||
        (profile as any)?.aboutBusiness ||
        (profile as any)?.businessAbout ||
        "";
      if (typeof bn === "string" && bn.trim()) businessName = bn.trim();
      if (typeof ab === "string" && ab.trim()) aboutBusiness = ab.trim();
    } catch {}

    // Normalize (TypeScript)
    if (typeof (businessName as any) !== "string") businessName = "";
    if (typeof (aboutBusiness as any) !== "string") aboutBusiness = "";

    // Fallbacks
    if (!businessName.trim()) businessName = "Infinity AI Workforce";
    if (!aboutBusiness.trim()) aboutBusiness = "";



    // ✅ Multi-tenant scope: require userId (compound unique Lead: [userId, email])
    const recipientRaw = (body.email ?? body.to ?? body.recipientEmail ?? "").toString().trim();
    const subject = (body.subject ?? "").toString().trim();
    let draftBody = (body.body ?? body.text ?? "").toString();

    // ================================
    // AI generation mode (Office / Composer)
    // If caller provides `prompt`, generate subject + body.
    // Back-compat: if subject/body provided, we just save.
    // ================================
    const promptRawRaw = (body.prompt ?? "").toString().trim();
    const promptRaw = promptRawRaw
      .replace(/----\s*INFINITY_APPT_META\s*----[\s\S]*?----\s*\/INFINITY_APPT_META\s*----/gi, "")
      .trim();
    const lockSubject = Boolean(body.lockSubject ?? body.subjectLocked ?? body.lockedSubject);
    const modeRaw = (body.mode ?? "").toString().trim() || "outreach";
    const boxRaw = (body.box ?? "").toString().trim();
    const intentRaw = (body.intent ?? "").toString().trim();
    const sourceRaw = (body.source ?? body.meta?.source ?? "office").toString();

    let subjectGen = subject;

    if (promptRaw && (!subjectGen || !draftBody.trim())) {
      const sys =
        "You write human-like business emails on behalf of the user’s business. " +
        "Return ONLY valid JSON with keys: subject, body. No extra text. " +
        (lockSubject ? "IMPORTANT: subject is locked by user selection. Do NOT change the subject." : "");

      const lines: string[] = [];
      lines.push(`MODE: ${modeRaw}`);
      if (boxRaw) lines.push(`BOX: ${boxRaw}`);
      if (intentRaw) lines.push(`INTENT: ${intentRaw}`);
      lines.push(`SOURCE: ${sourceRaw}`);
      lines.push("");
      lines.push("BUSINESS INFO (authoritative):");
      lines.push(`Business Name: ${businessName}`);
      lines.push(`About: ${aboutBusiness || "(not provided)"}`);
      lines.push("");
      lines.push("PROMPT:");
      lines.push(promptRaw);
      lines.push("");
      lines.push("Rules:");
      lines.push("SELECTED_TEMPLATE_INTENT_IS_AUTHORITATIVE: The caller selected INTENT/BOX from a dropdown. Follow them even if the thread/context mentions other topics.");

// HARD LOCK: If caller provided box/intent, NEVER override downstream
if (boxRaw) {
  lines.push(`AUTHORITATIVE_BOX: ${boxRaw}`);
}
if (intentRaw) {
  lines.push(`AUTHORITATIVE_INTENT: ${intentRaw}`);
}
lines.push("RULE: Do not reinterpret or reclassify intent/box when AUTHORITATIVE_* is present.");

      lines.push("If the prompt/context conflicts with INTENT, do NOT switch intents. Stay on INTENT and write the correct email for that intent.");
      lines.push("If INTENT starts with 'Appointment', you must generate an appointment email matching the exact intent (Confirmation vs Reminder vs Reschedule).");
      lines.push("If lockSubject is true, the subject is fixed. Do NOT change it — only generate the body.");

      lines.push("- Subject: short, specific.");
      lines.push("- Body: friendly, natural, not robotic.");
      lines.push("- 2–5 short paragraphs, include a clear next step.");
      lines.push("- No hard-sell.");
      lines.push("");
      lines.push('Return JSON: { "subject": "...", "body": "..." }');

      const user = lines.join("\\n");

      const completion = await openai.chat.completions.create({
        model: "gpt-4.1-mini",
        messages: [
          { role: "system", content: sys },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      try {
        const parsed = JSON.parse(raw);
        const subj = typeof parsed.subject === "string" ? parsed.subject.trim() : "";
        const bodyOut = typeof parsed.body === "string" ? parsed.body : "";
        if (subj && !lockSubject) subjectGen = subj;
        if (bodyOut && bodyOut.trim()) draftBody = bodyOut;
      } catch (e) {
        // Fallback: use raw as body if JSON parsing fails
        if (!draftBody.trim() && String(raw).trim()) draftBody = String(raw);
      }
    }
    if (!recipientRaw) {
      return NextResponse.json({ ok: false, error: "Recipient email is required" }, { status: 400 });
    }
    if (!subjectGen) {
      return NextResponse.json({ ok: false, error: "Subject is required" }, { status: 400 });
    }
    if (!draftBody.trim()) {
      return NextResponse.json({ ok: false, error: "Draft body is required" }, { status: 400 });
    }


    // If caller only wants a preview (Office Composer Generate), do NOT persist EmailDraft.
    // This prevents 'Pending Replies' from filling up on every Generate click.
    if (!saveDraft) {
  // ✅ Normalize draft body to be SEND-READY (what the user sees is what is sent)
  // 1) Fix orphan braces like "Hey Joe}" → "Hey Joe"
  draftBody = String(draftBody || "").replace(/([A-Za-z0-9])\}+(?=[\s]*[,!.?\n<，])/g, "$1");

  // 2) Enforce standardized signature (prevents "The ___ Team" + ensures phone formatting)
  let __sigPhone = "";
  try {
    const profSig = await getActiveWorkforceProfile(userId);
    const rawPhone =
      (profSig as any)?.phone ||
      (profSig as any)?.companyPhone ||
      (profSig as any)?.businessPhone ||
      (profSig as any)?.ownerPhone ||
      "";
    __sigPhone = rawPhone ? String(rawPhone).trim() : "";
  } catch {
    // ignore
  }

  draftBody = enforceStandardEmailSignatureText(
    String(draftBody || ""),
    String(businessName || "Infinity AI Workforce"),
    __sigPhone || ""
  );

  const __DRAFT_SIG_APPLIED__ = true;

      return NextResponse.json({ ok: true, subject: subjectGen, body: draftBody, saved: false }, { status: 200 });
    }

    // Resolve leadId:
    let resolvedLeadId: string | null = null;

    // If caller sent a leadId and it exists, use it
    if (body.leadId) {
      const maybe = await prisma.lead.findFirst({ where: { id: String(body.leadId), userId } });
      if (maybe) resolvedLeadId = maybe.id;
    }

    // Otherwise upsert Lead by recipient email
    if (!resolvedLeadId) {
      const email = recipientRaw;
      const fallbackName = email.includes("@") ? email.split("@")[0] : "Lead";

      const lead = await prisma.lead.upsert({
        where: { userId_email: { userId, email } },
        create: {
          userId,

          email,
          name: fallbackName || "Lead",
          source: sourceRaw,
          message: subjectGen,
        },
        update: {
          source: sourceRaw,
          message: subjectGen,
        },
      });

      resolvedLeadId = lead.id;
    }

    const draft = await prisma.emailDraft.create({
      data: {
        leadId: resolvedLeadId,
        subject: subjectGen,
        body: draftBody,
        status: "pending",
        reason: body.reason ? String(body.reason) : null,
        originalEmailId: body.originalEmailId ? String(body.originalEmailId) : null,
      },
    });

    return NextResponse.json({ ok: true, subject: subjectGen, body: draftBody, draft }, { status: 200 });
  } catch (error) {
    console.error("[POST /api/workforce/email-drafts] Error creating draft:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to create draft",
        dev: process.env.NODE_ENV !== "production" ? String((error as any)?.message || error) : undefined,
      },
      { status: 500 }
    );
  }
}
