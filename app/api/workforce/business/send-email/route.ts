/**
 * BUSINESS EMAIL ROUTE
 * -------------------
 * This route is intentionally separate from Office/Tier1 send-email.
 * Reason:
 * - Business emails are single-send by design
 * - Prevents accidental bulk routing or feature-flag bleed
 * - Allows Business-specific composer logic & templates
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Resend } from "resend";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { buildBestRegardsSignature } from "@/lib/workforce/signature";
import { prisma } from "@/lib/prisma";
import { applyLeadTemplate } from "@/lib/email/template";
import { appendEmailSignature } from "@/lib/workforce/emailSignature";


function __bizFormatPhone(raw: string): string {
  const s = String(raw || "").trim();
  const digits = s.replace(/\D/g, "");
  if (digits.length === 10) return `${digits.slice(0,3)}-${digits.slice(3,6)}-${digits.slice(6)}`;
  if (digits.length === 11 && digits.startsWith("1")) {
    const d = digits.slice(1);
    return `${d.slice(0,3)}-${d.slice(3,6)}-${d.slice(6)}`;
  }
  return s;
}

function __bizFixStrayBraces(s: string): string {
  // Remove a stray '}' before punctuation/newline/HTML boundaries (ex: "Joe}," -> "Joe,")
  return String(s || "").replace(/\}(?=[\s]*[,!.?\n<])/g, "");
}

function __bizStripTrailingSignoffText(text: string): string {
  let t = String(text || "").trim();
  t = t.replace(/\n{0,2}(best regards|best|regards|sincerely|thanks|thank you|talk soon)\b[\s\S]*$/i, "").trim();
  return t;
}

function __bizStripTrailingSignoffHtml(html: string): string {
  let h = String(html || "").trim();
  h = h.replace(/<p>\s*(Best regards|Best|Regards|Sincerely|Thanks|Thank you|Talk soon)\b[\s\S]*?<\/p>\s*$/gi, "").trim();
  return h;
}

function __bizEnforceStandardEmailSignatureText(text: string, businessName: string, businessPhone?: string): string {
  const bn = String(businessName || "Infinity AI Workforce").trim() || "Infinity AI Workforce";
  const p = __bizFormatPhone(String(businessPhone || "").trim());
  const base = __bizStripTrailingSignoffText(text);
  const lines = ["Best regards,", bn];
  if (p) lines.push(p);
  return (base ? base + "\n\n" : "") + lines.join("\n");
}

function __bizEnforceStandardEmailSignatureHtml(html: string, businessName: string, businessPhone?: string): string {
  const bn = String(businessName || "Infinity AI Workforce").trim() || "Infinity AI Workforce";
  const p = __bizFormatPhone(String(businessPhone || "").trim());
  const base = __bizStripTrailingSignoffHtml(html);
  const sig = `<p>Best regards,<br/>${bn}${p ? `<br/>${p}` : ""}</p>`;
  return (base ? base + "\n" : "") + sig;
}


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
    // - Office: { to, subject, text/html, meta }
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
    let businessPhone = "";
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
      <p>Best regards,<br/>${businessName}${aboutBusiness ? `<br/><span style="color:#64748b;">${aboutBusiness}</span>` : ""}</p>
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


    // ✅ Sender identity (always driven by the user's saved business profile when available)
    // Fallbacks are safe defaults.
    let fromEmail = "support@mynewinfinityai.com";
    let replyToEmail = "wes@mynewinfinityai.com";

    try {
      const prof = await getActiveWorkforceProfile(userId);
      const rawPhone = (prof as any)?.phone || (prof as any)?.companyPhone || (prof as any)?.businessPhone || (prof as any)?.ownerPhone || "";
      if (rawPhone && String(rawPhone).trim()) businessPhone = String(rawPhone).trim();
      const companyEmail = (prof as any)?.companyEmail ? String((prof as any).companyEmail).trim() : "";
      const replyTo = (prof as any)?.replyToEmail ? String((prof as any).replyToEmail).trim() : "";
      if (companyEmail) fromEmail = companyEmail;
      if (replyTo) replyToEmail = replyTo;
    } catch {
      // ignore
    }

    // 🔒 Enforce standardized email signature (all tiers)
    // Requirement: Best regards, <business name>, <phone number only>

    let sigPhone = "";

    try {
      const prof2 = await getActiveWorkforceProfile(userId);
      const p2 = (prof2 as any)?.phone ? String((prof2 as any).phone).trim() : "";
      if (p2) sigPhone = p2;
    } catch {
      // ignore
    }

    // Remove any existing "Best regards" block and append our standard signature.
    const signatureHtml =
      `<p>Best regards,<br/>${escapeHtml(businessName)}${sigPhone ? `<br/>${escapeHtml(sigPhone)}` : ""}</p>`;
    const htmlStripped = String(html2 || "").replace(/<p>\s*Best regards,[\s\S]*?<\/p>/gi, "").trim();
    const htmlFinal = (htmlStripped ? htmlStripped + "\n" : "") + signatureHtml;

    const { data, error } = await resend.emails.send({
      from: `${businessName} <${fromEmail}>`,
      to: recipientEmail,
      subject: __bizFixStrayBraces(subject2),
      html: __bizEnforceStandardEmailSignatureHtml(__bizFixStrayBraces(htmlFinal), businessName, businessPhone),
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
              source: "business-email",
              message: subject2,
            },
          })
        : await prisma.lead.create({
            data: {
              userId,
              email: recipientEmail,
              name: name || "",
              source: "business-email",
              message: subject2,
            },
          });

      await prisma.leadEmail.create({
        data: {
          leadId: lead.id,
          direction: "outbound",
          fromAddress: fromEmail,
          toAddress: recipientEmail,
          subject,
          body: html2,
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


function stripExistingSignatureText(text: string) {
  let stripped = String(text || "").trim();

  // Remove common sign-offs if they appear at the END
  stripped = stripped.replace(/\n{0,2}(best regards|best regards,)\b[\s\S]*$/i, "").trim();
  stripped = stripped.replace(/\n{0,2}(regards|regards,|sincerely|sincerely,|thank you|thank you,|thanks|thanks,|talk soon|talk soon,)\b[\s\S]*$/i, "").trim();

  return stripped;
}


function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
