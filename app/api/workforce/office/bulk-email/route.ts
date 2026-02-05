import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Resend } from "resend";
import { applyLeadTemplate } from "@/lib/email/template";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const resend = new Resend(process.env.RESEND_API_KEY!);

// simple email validator to keep Resend happy
function isValidEmail(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed);
}

function parseEmails(input: string): string[] {
  const raw = input
    .split(/\r?\n|,|\s+/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of raw) {
    const lower = e.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      out.push(e);
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
try {
    const body = await req.json();

    const emailsRaw: string | undefined = body.emails; // textarea string
    const subject: string | undefined = body.subject;
    const textBody: string | undefined = body.body;
    const mode: string | undefined = body.mode;

    if (!emailsRaw || !emailsRaw.trim()) {
      return NextResponse.json({ error: "No emails provided." }, { status: 400 });
    }
    if (!subject || !textBody) {
      return NextResponse.json(
        { error: "Subject and body are required for bulk email." },
        { status: 400 }
      );
    }


    const safeSubject = String(subject);
    const safeBody = String(textBody);
    const emails = parseEmails(emailsRaw).filter(isValidEmail);

    if (!emails.length) {
      return NextResponse.json(
        { error: "No valid email addresses found. Check your list." },
        { status: 400 }
      );
    }

    // Upsert each email into Lead
    const leads = await Promise.all(
      emails.map((email) =>
        prisma.lead.upsert({
          where: { userId_email: { userId, email: email.trim() } },
          update: {},
          create: {
            userId,
            email: email.trim(),
            name: "",
          },
        })
      )
    );

    // Per-lead send (required for {{name}} templating)
    const validLeads = leads.filter((l) => isValidEmail(l.email));

    if (!validLeads.length) {
      return NextResponse.json(
        { error: "No valid email addresses found. Check your list." },
        { status: 400 }
      );
    }

    const from =
      process.env.RESEND_FROM_EMAIL ||
      "Infinity AI Workforce <no-reply@mynewinfinityai.com>";

    const sent: Array<{ id: string; to: string }> = [];
    const skipped: Array<{ id: string; reason: string; email?: string | null }> = [];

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

        const renderedSubject = applyLeadTemplate(safeSubject, lead);
        const renderedText = applyLeadTemplate(safeBody, lead);
        const renderedHtml = renderedText.replace(/\n/g, "<br/>");

        try {
          const resp = await resend.emails.send({
            from,
            to,
            subject: renderedSubject,
            text: renderedText,
            html: renderedHtml,
            replyTo: "wes@mynewinfinityai.com",
            headers: {
              "X-InfinityAI-Bulk-Mode": mode || "office",
              "X-InfinityAI-Source": "office-dashboard",
            },
          });

          if ((resp as any)?.error) {
            skipped.push({
              id: lead.id,
              reason: (resp as any)?.error?.message || "resend_error",
              email: lead.email,
            });
            continue;
          }

          sent.push({ id: lead.id, to });
        } catch (err: any) {
          skipped.push({ id: lead.id, reason: err?.message || "exception", email: lead.email });
        }
      }
    }

    for (let k = 0; k < Math.min(concurrency, validLeads.length); k++) {
      runners.push(runOne());
    }
    await Promise.all(runners);

    return NextResponse.json({
      ok: true,
      totalProvided: parseEmails(emailsRaw).length,
      totalValid: emails.length,
      totalRequested: validLeads.length,
      totalSent: sent.length,
      totalSkipped: skipped.length,
      sent,
      skipped,
      leadIds: leads.map((l) => l.id),
    });
  } catch (err: any) {
    console.error("[office/bulk-email] General error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to process office bulk email request." },
      { status: 500 }
    );
  }
}
