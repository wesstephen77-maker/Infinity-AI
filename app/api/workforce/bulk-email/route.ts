import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Resend } from "resend";
import type { CreateEmailOptions } from "resend";
import { flags } from "@/lib/workforce/flags";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { applyLeadTemplate } from "@/lib/email/template";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
const resend = new Resend(process.env.RESEND_API_KEY!);

// simple email validator to keep Resend happy
function isValidEmail(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  // very simple but enough for Resend's requirement
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed);
}

function enforceStandardEmailSignature(body: string, businessName: string, businessPhone?: string) {
  const bn = String(businessName || "Infinity AI Workforce").trim() || "Infinity AI Workforce";
  const phone = String(businessPhone || "").trim();

  let stripped = String(body || "").trim();

  // If there's a "Best regards" block at the end, remove it and anything after it.
  stripped = stripped.replace(/\n{0,2}(best regards|best regards,)\b[\s\S]*$/i, "").trim();

  // Also strip other common endings if they appear as the final sign-off
  stripped = stripped.replace(/\n{0,2}(regards|regards,|sincerely|sincerely,|thank you|thank you,|thanks|thanks,|talk soon|talk soon,)\b[\s\S]*$/i, "").trim();

  const sigLines: string[] = ["Best regards,", bn];
  if (phone) sigLines.push(phone);

  return (stripped ? stripped + "\n\n" : "") + sigLines.join("\n");
}


export async function POST(req: NextRequest) {
  
  // 🔐 Tenant guard
  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
  if (!userId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
// Feature flag gate (prod safety)
  if (!flags.bulkEmail) {
    return NextResponse.json(
      { ok: false, error: "Bulk email is temporarily disabled." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    const leadIds: string[] = body.leadIds ?? [];
    const subject: string | undefined = body.subject;
    const textBody: string | undefined = body.body;
    const mode: string | undefined = body.mode; // "reengage" | "promo" etc.

    if (!leadIds.length) {
      return NextResponse.json(
        { error: "No leadIds provided for bulk email." },
        { status: 400 }
      );
    }

    if (!subject || !textBody) {
      return NextResponse.json(
        { error: "Subject and body are required for bulk email." },
        { status: 400 }
      );
    }

    // TS narrow: after validation, treat as definite strings
    const safeSubject = subject;
    const safeBody = textBody;

    // Business identity for standardized signature (tenant-scoped)
    let businessNameForSig = "Infinity AI Workforce";
    let businessPhoneForSig = "";

    try {
      const prof = await getActiveWorkforceProfile(userId);
      const bn = (prof as any)?.businessName ? String((prof as any).businessName).trim() : "";
      const ph = (prof as any)?.phone ? String((prof as any).phone).trim() : "";
      if (bn) businessNameForSig = bn;
      if (ph) businessPhoneForSig = ph;
    } catch {
      // ignore
    }


        const leads = await prisma.lead.findMany({
      where: {
        userId,
        id: { in: leadIds },
        NOT: { email: { startsWith: "retired-" } },
      },
    });

    if (!leads.length) {
      return NextResponse.json(
        { error: "No leads found for the given IDs." },
        { status: 404 }
      );
    }
    // Per-lead send (required for {{name}} templating)
    const validLeads = leads.filter((l) => isValidEmail(l.email));

    if (!validLeads.length) {
      return NextResponse.json(
        {
          error:
            "No valid email addresses found for selected leads. Check your contacts.",
        },
        { status: 400 }

      );
    }

    // If you have a dedicated Resend from-address, prefer that
    const from =
      process.env.RESEND_FROM_EMAIL ||
      "Infinity AI Workforce <no-reply@mynewinfinityai.com>";

    const sent: Array<{ id: string; to: string }> = [];
    const skipped: Array<{ id: string; reason: string; email?: string | null }> = [];
    // Small concurrency limiter (keeps Resend happy)
    const concurrency = 5;
    let idx = 0;

    const runners: Promise<void>[] = [];

        async function runOne() {
      while (true) {
        const myIdx = idx++;
        if (myIdx >= validLeads.length) return;

        const lead = validLeads[myIdx];
        const to = String(lead.email || "").trim();

        if (!isValidEmail(to)) {
          skipped.push({ id: lead.id, reason: "invalid_email", email: lead.email });
          continue;
        }

        // Apply per-lead placeholders
        const renderedSubject = applyLeadTemplate(safeSubject, lead);
        const renderedText0 = applyLeadTemplate(safeBody, lead);
        const renderedText = enforceStandardEmailSignature(renderedText0, businessNameForSig, businessPhoneForSig);
        const renderedHtml = renderedText.replace(/\n/g, "<br/>");

        try {
          const payload: CreateEmailOptions = {
            from,
            to,
            subject: renderedSubject,
            text: renderedText,
            html: renderedHtml,
          };

          if (mode) {
            (payload as any).tags = [{ name: "mode", value: String(mode) }];
          }

          const resp = await resend.emails.send(payload);

          if ((resp as any)?.error) {
            console.error("[bulk-email] Resend error for lead", lead.id, (resp as any).error);
            skipped.push({
              id: lead.id,
              reason: (resp as any)?.error?.message || "resend_error",
              email: lead.email,
            });
            continue;
          }

          sent.push({ id: lead.id, to });
        } catch (err: any) {
          console.error("[bulk-email] Resend exception for lead", lead.id, err);
          skipped.push({ id: lead.id, reason: err?.message || "exception", email: lead.email });
        }
      }
    }

    async function runQueueJS() {
      for (let k = 0; k < Math.min(concurrency, validLeads.length); k++) {
        runners.push(runOne());
      }
      await Promise.all(runners);
    }

    await runQueueJS();
    return NextResponse.json({
      ok: true,
      totalRequested: leadIds.length,
      totalValid: validLeads.length,
      totalSent: sent.length,
      totalSkipped: skipped.length + (leadIds.length - validLeads.length),
      sent,
      skipped,
    });
  } catch (err: any) {
    console.error("[bulk-email] General error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to process bulk email request." },
      { status: 500 }
    );
  }
}