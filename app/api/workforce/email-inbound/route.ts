import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scoreLeadById } from "@/lib/workforce/scoreLead";

import { Resend } from "resend";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { buildInjectedContext } from "@/lib/workforce/ai/prompt";
import type { ComposeContext } from "@/lib/workforce/ai/types";
import { generateAiMessage } from "@/lib/workforce/ai/generate";

const resend = new Resend(process.env.RESEND_INBOUND_API_KEY || process.env.RESEND_API_KEY || "");

function extractEmailAddress(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const match = raw.match(/<(.+?)>/);
  if (match) return match[1].toLowerCase();
  return raw.trim().toLowerCase();
}

function safeTrim(v: any) {
  return String(v ?? "").trim();
}

function jsonError(msg: string, status = 400) {
  return NextResponse.json({ ok: false, error: msg }, { status });
}

export async function POST(req: NextRequest) {
  try {
    const webhookSecret = String(process.env.RESEND_INBOUND_WEBHOOK_SECRET || "").trim();
    if (!webhookSecret) return jsonError("Missing RESEND_INBOUND_WEBHOOK_SECRET", 500);

    const payload = await req.text();
    let body: any = null;

    const svixId = req.headers.get("svix-id") || "";
    const svixTs = req.headers.get("svix-timestamp") || "";
    const svixSig = req.headers.get("svix-signature") || "";

    const hasSvix = !!svixId && !!svixTs && !!svixSig;

    if (hasSvix) {
      body = resend.webhooks.verify({
        payload,
        headers: { id: svixId, timestamp: svixTs, signature: svixSig },
        webhookSecret,
      });
    } else {
      const devSecret = req.headers.get("x-inbound-secret") || "";
      if (devSecret !== webhookSecret) {
        return jsonError("Unauthorized (missing valid svix headers or x-inbound-secret)", 401);
      }
      body = JSON.parse(payload || "{}");
    }

    const userId = safeTrim(body?.userId);
    if (!userId) return jsonError("Missing userId in inbound payload", 400);

    const rawFrom: string | undefined = body.from;
    const rawTo: string | undefined = body.to;
    const subjectRaw: string | undefined = body.subject;
    const textRaw: string | undefined = body.text || body.body || "";
    const provider: string = safeTrim(body.provider) || "resend-inbound";
    const providerId: string = safeTrim(body.messageId || body.id) || "";

    const fromAddress = extractEmailAddress(rawFrom);
    const toAddress = extractEmailAddress(rawTo);
    const subject = safeTrim(subjectRaw);
    const text = String(textRaw ?? "");

    if (!fromAddress || !toAddress) {
      return jsonError("Missing from/to in inbound email", 400);
    }

    let lead = await prisma.lead.findUnique({
      where: { userId_email: { userId, email: fromAddress } },
    });

    if (!lead) {
      lead = await prisma.lead.create({
        data: {
          userId,
          email: fromAddress,
          name: "",
          source: "email-inbound",
          message: subject || null,
        },
      });
    }

    await prisma.leadEmail.create({
      data: {
        leadId: lead.id,
        direction: "inbound",
        fromAddress,
        toAddress,
        subject: subject || null,
        body: text || "",
        provider,
        providerId: providerId || null,
      },
    });

    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        lastContactAt: new Date(),
        lastContactType: "email-inbound",
      },
    });

    const recent = await prisma.leadEmail.findMany({
      where: { leadId: lead.id },
      orderBy: { createdAt: "desc" },
      take: 6,
    });

    const thread = recent
      .slice()
      .reverse()
      .map((m) => {
        const dir = m.direction === "outbound" ? "OUTBOUND" : "INBOUND";
        const sub = m.subject ? `Subject: ${m.subject}\n` : "";
        return [
          `--- ${dir} (${m.createdAt.toISOString()}) ---`,
          `From: ${m.fromAddress}`,
          `To: ${m.toAddress}`,
          sub.trim(),
          (m.body || "").trim(),
        ].filter(Boolean).join("\n");
      })
      .join("\n\n");

    let businessName = "Infinity AI Workforce";
    let businessIndustry = "";
    let businessAbout = "";
    try {
      const prof = await getActiveWorkforceProfile(userId);
      if (prof) {
        businessName = String((prof as any).businessName || businessName);
        businessIndustry = String((prof as any).industry || "");
        businessAbout = String((prof as any).about || "");
      }
    } catch {}

    const ctx: ComposeContext = {
      channel: "email",
      box: "unified_inbox",
      intent: "reply",
      businessName,
      businessIndustry,
      businessAbout,
      name: (lead.name || "there").toString(),
      email: fromAddress,
      phone: (lead.phone || "").toString(),
    };

    const injected = buildInjectedContext(ctx);

    const rules = [
      "Hard rules:",
      "- DO NOT claim specific appointment availability.",
      "- Ask for a preferred day/time window and confirm availability will be checked.",
      "- Keep it human, concise, and professional.",
      "- Ask ONE clear next-step question.",
      "- Sign off using the business name only."
    ].join("\n");

    const goal =
      "Draft a professional, human reply to the inbound email. " +
      "If scheduling is mentioned, ask for a preferred time window instead of offering times.";

    const out = await generateAiMessage({
      channel: "email",
      ctx,
      goal,
      userPrompt: [
        injected,
        "",
        rules,
        "",
        "INBOUND EMAIL THREAD:",
        thread || "(none)",
        "",
        "WRITE THE EMAIL REPLY NOW."
      ].join("\n"),
    });

    const aiBody = String(out?.text || "").trim();
    if (aiBody) {
      const aiSubject =
        String(out?.subject || "").trim() ||
        (subject ? (subject.toLowerCase().startsWith("re:") ? subject : `Re: ${subject}`) : "Re: Follow-up");

      await prisma.emailDraft.create({
        data: {
          leadId: lead.id,
          subject: aiSubject,
          body: aiBody,
          status: "pending",
          reason: "email-inbound",
          originalEmailId: providerId || null,
        },
      });
    }

    const scoring = await scoreLeadById(lead.id);

    return NextResponse.json({ ok: true, leadId: lead.id, scoring, drafted: !!aiBody });
  } catch (err) {
    console.error("[email-inbound] Error:", err);
    return NextResponse.json({ ok: false, error: "Failed to process inbound email" }, { status: 500 });
  }
}
