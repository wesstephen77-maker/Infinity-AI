import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { Resend } from "resend";
import { applyLeadTemplate } from "@/lib/email/template";

const resend = new Resend(process.env.RESEND_API_KEY!);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    let businessName = "Infinity AI Workforce";
    try {
      const profile = await getActiveWorkforceProfile();
      const bn = profile?.businessName ? String(profile.businessName).trim() : "";
      if (bn) businessName = bn;
    } catch (e) {}
    const draftId: string | undefined = body.id;

    if (!draftId) {
      return NextResponse.json(
        { ok: false, error: "Draft ID is required" },
        { status: 400 }
      );
    }

    const draft = await prisma.emailDraft.findUnique({
      where: { id: draftId },
      include: {
        lead: true,
      },
    });

    if (!draft) {
      return NextResponse.json(
        { ok: false, error: "Draft not found" },
        { status: 404 }
      );
    }

    const lead = draft.lead;

    // Apply global placeholders ({{name}}, {{first_name}}, {{email}})
    const leadCtx = { name: lead?.name ?? null, email: lead?.email ?? null };
    const subject2 = applyLeadTemplate(String(draft.subject || ""), leadCtx);
    const body2 = applyLeadTemplate(String(draft.body || ""), leadCtx);
    const html2 = body2.replace(/\n/g, "<br/>");
    const text2 = body2;


    if (!lead?.email) {
      return NextResponse.json(
        { ok: false, error: "Lead has no email address" },
        { status: 400 }
      );
    }

    const { data, error } = await resend.emails.send({
      from: `${businessName} <support@mynewinfinityai.com>`,
      to: lead.email,
      subject: subject2,
      html: draft.body.replace(/\n/g, "<br/>"),
      replyTo:
        process.env.WORKFORCE_REPLY_TO_EMAIL || "wes@mynewinfinityai.com",
    });

    if (error) {
      console.error("[email-drafts/send] Resend error:", error);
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
        body: body2,
        provider: "resend",
        providerId: (data as any)?.id ?? null,
        intent: draft.reason ?? "reply",
        sentiment: "positive",
      },
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        lastContactAt: new Date(),
        lastContactType: "email-outbound",
        leadScore: Math.min(100, lead.leadScore + 10),
        leadStatus: lead.leadStatus === "cold" ? "warm" : lead.leadStatus,
      },
    });

    await prisma.emailDraft.update({
      where: { id: draft.id },
      data: {
        status: "sent",
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[email-drafts/send] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
