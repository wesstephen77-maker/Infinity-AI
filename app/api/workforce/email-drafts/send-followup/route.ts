import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { Resend } from "resend";
import OpenAI from "openai";
import { applyLeadTemplate } from "@/lib/email/template";
import { flags } from "@/lib/workforce/flags";

const resend = new Resend(process.env.RESEND_API_KEY!);
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

export async function POST(req: NextRequest) {
  // Feature flag gate (prod safety)
  if (!flags.followups) {
    return NextResponse.json(
      { ok: false, error: "Follow-up sending is temporarily disabled." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    let businessName = "Infinity AI Workforce";
    try {
      const profile = await getActiveWorkforceProfile();
      const bn = profile?.businessName ? String(profile.businessName).trim() : "";
      if (bn) businessName = bn;
    } catch (e) {}

    const leadId: string | undefined = body.leadId;
    const kind: "email" | "reengage" | undefined = body.kind;

    if (!leadId) {
      return NextResponse.json(
        { ok: false, error: "leadId is required" },
        { status: 400 }
      );
    }

    if (!kind) {
      return NextResponse.json(
        { ok: false, error: "kind is required" },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      return NextResponse.json(
        { ok: false, error: "Lead not found" },
        { status: 404 }
      );
    }

    if (!lead.email) {
      return NextResponse.json(
        { ok: false, error: "Lead has no email address" },
        { status: 400 }
      );
    }

    const prompt = `
You are emailing a lead on behalf of Infinity AI Workforce (an AI receptionist and lead management system).

Lead:
- Name: ${lead.name || "Unknown"}
- Email: ${lead.email}
- Status: ${lead.leadStatus || "cold"}
- Score: ${lead.leadScore ?? 0}
- Source: ${lead.source || "unknown"}

Type of follow-up:
- ${kind === "reengage" ? "Re-engagement / revive interest" : "General follow-up / nurture"}

Write:
1) A short subject line.
2) A friendly, conversational email body (2–4 short paragraphs).
3) Make it feel like a human wrote it, not a bot.
4) Do NOT hard-sell. Invite them to reply or book a quick call.

Return ONLY JSON:
{
  "subject": "string",
  "body": "string with \\n for new lines"
}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a helpful sales assistant for Infinity AI Workforce. Always answer with valid JSON only.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";

    let subject = "";
    let emailBody = "";

    try {
      const parsed = JSON.parse(raw);
      subject = typeof parsed.subject === "string" ? parsed.subject : "";
      emailBody = typeof parsed.body === "string" ? parsed.body : "";
    } catch (err) {
      console.error("[email-drafts/send-followup] JSON parse error:", err);
      subject = "Quick check-in from Infinity AI Workforce";
      emailBody = raw;
    }

    if (!subject) {
      subject = "Quick check-in from Infinity AI Workforce";
    }

    if (!emailBody) {
      emailBody =
        "Hey there,\n\nJust wanted to check in and see how things are going. If now is a better time to revisit Infinity AI Workforce, hit reply and we’ll help you get set up.\n\nTalk soon,\nInfinity AI Workforce";
    }

    
    // Apply global placeholders in case AI output contains {{name}} etc.
    const leadCtx = { name: lead.name ?? null, email: lead.email ?? null };
    const subject2 = applyLeadTemplate(subject, leadCtx);
    const emailBody2 = applyLeadTemplate(emailBody, leadCtx);
    const html2 = emailBody2.replace(/\n/g, "<br/>");
    const text2 = emailBody2;


    const { data, error } = await resend.emails.send({
      from: `${businessName} <support@mynewinfinityai.com>`,
      to: lead.email,
      subject: subject2,
      html: html2,
      text: text2,
      replyTo:
        process.env.WORKFORCE_REPLY_TO_EMAIL || "wes@mynewinfinityai.com",
    });

    if (error) {
      console.error("[email-drafts/send-followup] Resend error:", error);
      return NextResponse.json(
        { ok: false, error: "Failed to send email" },
        { status: 500 }
      );
    }

    await prisma.leadEmail.create({
      data: {
        leadId: lead.id,
        direction: "outbound",
        fromAddress: "support@mynewinfinityai.com",
        toAddress: lead.email,
        subject: subject2,
        body: emailBody2,
        provider: "resend",
        providerId: (data as any)?.id ?? null,
        intent: kind === "reengage" ? "reengage" : "followup",
        sentiment: "positive",
      },
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        lastContactAt: new Date(),
        lastContactType:
          kind === "reengage" ? "email-reengage" : "email-followup",
        leadScore: Math.min(100, (lead.leadScore ?? 0) + 10),
        leadStatus:
          lead.leadStatus === "cold"
            ? "warm"
            : lead.leadStatus ?? "warm",
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[email-drafts/send-followup] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}