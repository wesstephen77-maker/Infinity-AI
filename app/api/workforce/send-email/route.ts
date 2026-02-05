import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Resend } from "resend";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { buildBestRegardsSignature } from "@/lib/workforce/signature";
import { prisma } from "@/lib/prisma";
import { applyLeadTemplate } from "@/lib/email/template";
import { appendEmailSignature } from "@/lib/workforce/emailSignature";

const resend = new Resend(process.env.RESEND_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const session = await getServerSession(authOptions);
    const userId = (session as any)?.user?.id as string | undefined;
    if (!userId) {
  // Append standardized signature (once)

      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    // ✅ Accept BOTH formats:
    // - Tier1 legacy: { email, name, industry }
    // - Office/Business: { to, subject, text/html, meta }
    const recipientEmail: string | undefined = (body?.to || body?.email || "").toString().trim() || undefined;

    if (!recipientEmail) {
      console.error("[workforce/send-email] Missing recipient in request body:", body);
      return NextResponse.json({ ok: false, error: "Recipient email is required" }, { status: 400 });
    }

    // If Office sent a subject/text/html, use it as-is.
    const explicitSubject = body?.subject ? String(body.subject) : null;
    const explicitText = body?.text ? String(body.text) : null;
    const explicitHtml = body?.html ? String(body.html) : null;

    const name: string = (body?.name ?? "there").toString();
    const firstName = name.split(/\s+/).filter(Boolean)[0] || "there";
    const industryRaw: string | undefined = body?.industry ? String(body.industry) : undefined;
    const industry = (industryRaw || "").trim() || "General";

    // 🔹 Pull active Workforce profile so we can mirror the About section
    let businessName = "Infinity AI Workforce";
    let aboutBusiness = "";
    let businessIndustry = industry;
    let businessOverview = "";

    try {
      // ✅ Tenant-safe profile lookup (per signed-in user)
      const profile = await getActiveWorkforceProfile(userId);
      if (profile) {
        if (profile.businessName && String(profile.businessName).trim())
          businessName = String(profile.businessName).trim();
        if (profile.industry && String(profile.industry).trim())
          businessIndustry = String(profile.industry).trim();

        const about = (profile as any)?.about ? String((profile as any).about).trim() : "";
        businessOverview =
          about ||
          `You’re running a ${businessIndustry} business and looking to tighten up how calls and leads are handled. Infinity AI Workforce will plug into that front end and help keep everything organized.`;
      }
    } catch (profileErr) {
      console.error("[workforce/send-email] Error loading Workforce profile:", profileErr);
      businessOverview =
        "You’re running a growing business and looking for a better way to capture, organize, and follow up with leads automatically.";
    }

    if (!businessOverview) {
      businessOverview =
        "You’re running a growing business and looking for a better way to capture, organize, and follow up with leads automatically.";
    }

    // Default (Tier1) subject/body if Office didn’t provide one
    const industryLine =
      industry === "General" ? "help a business like yours:" : `help your ${industry} business:`;

    const defaultSubject = `Infinity AI Workforce – thanks for reaching out, ${firstName}`;
    const defaultHtml = `
      <p>Hey ${firstName},</p>
      <p>Thanks for reaching out about <strong>Infinity AI Workforce</strong>.</p>
      <p>${businessOverview}</p>
      <p>Here’s how Workforce can ${industryLine}</p>
      <ul>
        <li>Capture and organize inbound calls and leads automatically</li>
        <li>Handle follow-up emails and reminders without you lifting a finger</li>
        <li>Help schedule visits, estimates, and appointments so nothing slips through the cracks</li>
      </ul>
      <p>When you’re ready, we can plug Workforce directly into your calls, calendar, and email so it runs your front end like an AI receptionist.</p>
      <p>Just reply to this email with any questions or to get started.</p>
    `;

    const subject = explicitSubject || defaultSubject;

    // Prefer explicitHtml > explicitText > defaultHtml
    const html =
      (explicitHtml && explicitHtml.trim()) ||
      (explicitText && explicitText.trim()
        ? `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(stripExistingSignatureText(explicitText))}</pre>`
        : "") ||
      defaultHtml;

    // Global placeholder templating (works for Business + Office + any explicit HTML/text)
    const leadCtx = { name, email: recipientEmail };
    const subject2 = applyLeadTemplate(subject, leadCtx);
    const html2 = applyLeadTemplate(html, leadCtx);

    // 🔧 Clean generated content before enforcing signature (prevents double sign-offs)
    const html2StrippedSignoff = stripEmailSignoff(String(html2 || ""));
// 🔧 Cleanup: some generators accidentally leave orphan braces in greetings like "Hey Joe},"
// Remove a trailing "}" when it follows a word character and is immediately before common punctuation/newline/HTML.
const subject2Clean = String(subject2 || "")
  .replace(/([A-Za-z0-9])\}+(?=[\s]*[,!\.\?\n<，])/g, "$1");
const html2Clean = String(html2 || "")
  .replace(/([A-Za-z0-9])\}+(?=[\s]*[,!\.\?\n<，])/g, "$1");



// ✅ Use stripped signoff version for the actual send body
const html2StrippedSignoffClean = stripEmailSignoff(String(html2Clean || ""));

    // ✅ Sender identity (always driven by the user's saved business profile when available)
    // Fallbacks are safe defaults.
    let fromEmail = "support@mynewinfinityai.com";
    let replyToEmail = "wes@mynewinfinityai.com";

    try {
      const prof = await getActiveWorkforceProfile(userId);
      const companyEmail = (prof as any)?.companyEmail ? String((prof as any).companyEmail).trim() : "";
      const replyTo = (prof as any)?.replyToEmail ? String((prof as any).replyToEmail).trim() : "";
      if (companyEmail) fromEmail = companyEmail;
      if (replyTo) replyToEmail = replyTo;
    } catch {
      // ignore
    }

    // 🔒 Signature behavior
// Requirement:
// - Office: composer SHOULD already include signature, but if UI ever drops it during send,
//   enforce signature here ONLY for Office-scope sends.
// - Tier1 legacy: enforce standardized signature.
const meta = (body as any)?.meta || {};
const metaScopeRaw =
  String(meta?.tier || meta?.box || meta?.context || meta?.source || meta?.scope || "").toLowerCase();
const isOfficeScope = metaScopeRaw.includes("office");

// Detect composer-controlled send (Office/Biz-style payload)
const isComposerControlled = Boolean(
  explicitSubject &&
    ((explicitHtml && String(explicitHtml).trim()) ||
      (explicitText && String(explicitText).trim()))
);

// Default: send EXACT composer body (cleaned only for stray braces)
let htmlFinal = String(html2Clean || "").trim();

// For Tier1 OR Office: enforce standardized signature (prevents "Team" + ensures phone formatting)
if (!isComposerControlled || isOfficeScope) {
  let sigPhone = "";

  try {
    const prof2 = await getActiveWorkforceProfile(userId);
    const rawPhone =
      (prof2 as any)?.phone ||
      (prof2 as any)?.companyPhone ||
      (prof2 as any)?.businessPhone ||
      (prof2 as any)?.ownerPhone ||
      "";
    const p2 = rawPhone ? String(rawPhone).trim() : "";
    if (p2) sigPhone = formatPhonePretty(p2);
  } catch {
    // ignore
  }

  const signatureHtml =
    `<p>Best regards,<br/>${escapeHtml(businessName)}${sigPhone ? `<br/>${escapeHtml(sigPhone)}` : ""}</p>`;

  // Start from stripped-signoff body to prevent double sign-offs and "The ___ Team"
  const base = String(html2StrippedSignoffClean || "")
    .replace(/<p>\s*Best regards,[\s\S]*?<\/p>/gi, "")
    .replace(/(\n|<br\s*\/?>)\s*The\s+[A-Za-z0-9 '&.\-]+Team\s*$/i, "")
    .trim();

  htmlFinal = (base ? base + "\n" : "") + signatureHtml;
}

const { data, error } = await resend.emails.send({
      from: `${businessName} <${fromEmail}>`,
      to: recipientEmail,
      subject: subject2Clean,
      html: htmlFinal,
      replyTo: replyToEmail,
    });

    if (error) {
      console.error("[workforce/send-email] Resend API error:", error);
      return NextResponse.json({ ok: false, error: "Resend API error" }, { status: 500 });
    }

    const providerId = (data as any)?.id ?? (data as any)?.data?.id ?? null;
    // 🔹 Log to Lead + LeadEmail (best-effort) — tenant-scoped
    try {
      const existing = await prisma.lead.findFirst({
        where: { userId, email: recipientEmail },
        select: { id: true },
      });

      const lead = existing
        ? await prisma.lead.update({
            where: { id: existing.id },
            data: {
              name: name || undefined,
              source: "workforce-email",
              message: subject2Clean,
            },
          })
        : await prisma.lead.create({
            data: {
              userId,
              email: recipientEmail,
              name: name || "",
              source: "workforce-email",
              message: subject2Clean,
            },
          });

      await prisma.leadEmail.create({
        data: {
          leadId: lead.id,
          direction: "outbound",
          fromAddress: fromEmail,
          toAddress: recipientEmail,
          subject: subject2Clean,
          body: htmlFinal,
          provider: "resend",
          providerId: providerId ?? undefined,
        },
      });

      await prisma.lead.update({
        where: { id: lead.id },
        data: { lastContactAt: new Date(), lastContactType: "email-outbound" },
      });
    } catch (logErr) {
      console.error("[workforce/send-email] Failed to log Lead/LeadEmail:", logErr);
    }
return NextResponse.json({ ok: true, id: providerId });
  } catch (err) {
    console.error("[workforce/send-email] Error sending email:", err);
    return NextResponse.json({ ok: false, error: "Internal email error" }, { status: 500 });
  }
}


// 🔧 Strip common sign-offs from generated content so we don't double-sign.
// Also fixes orphan braces like "Joe}" -> "Joe".
function stripEmailSignoff(input: string): string {
  let t = String(input || "").trim();

  // Normalize weird unicode separators
  t = t.replace(/[\u2028\u2029]/g, "\n");

  // Fix orphan braces at end of words: "Joe}" or "Joe},"
  t = t.replace(/([A-Za-z0-9])\}+(?=[,!.?\n<])/g, "$1");

  // Remove trailing sign-off blocks near the end
  // e.g. "Best,", "Best regards,", "Regards,", "Sincerely,", "Thanks,"
  // If present, strip from that marker to end.
  t = t.replace(/(\n|<br\s*\/?>)\s*(Best regards|Best|Regards|Sincerely|Thanks|Thank you)\s*[,!.\-]?\s*(\n|<br\s*\/?>)[\s\S]*$/i, "").trim();

  // Remove a trailing single-line signoff if still there
  t = t.replace(/(\n|<br\s*\/?>)\s*(Best regards|Best|Regards|Sincerely|Thanks|Thank you)\s*[,!.\-]?\s*$/i, "").trim();

  // Also remove a trailing "The ___ Team" line if it survived
  t = t.replace(/(\n|<br\s*\/?>)\s*The\s+[A-Za-z0-9 '&.\-]+Team\s*$/i, "").trim();

  return t.trim();
}



function stripExistingSignatureText(text: string) {
  let stripped = String(text || "").trim();
  // Remove common sign-offs if they appear at the END (text mode)
  stripped = stripped.replace(/\n{0,2}(best regards|best regards,)\b[\s\S]*$/i, "").trim();
  stripped = stripped.replace(/\n{0,2}(regards|regards,|sincerely|sincerely,|thank you|thank you,|thanks|thanks,|talk soon|talk soon,)\b[\s\S]*$/i, "").trim();
  return stripped;
}



function formatPhonePretty(input: string): string {
  const raw = String(input || "").trim();
  const digits = raw.replace(/\D/g, "");
  const d = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (d.length !== 10) return raw;
  return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
