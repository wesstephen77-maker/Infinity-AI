import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { applyLeadTemplate } from "@/lib/email/template";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY!);

function isValidEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({} as any));
    const recipientsRaw = (body.recipients ?? []) as unknown[];

    const recipients = recipientsRaw
      .filter(isValidEmail)
      .map((e) => e.trim());

    if (!recipients.length) {
      return NextResponse.json(
        { error: "No valid recipient emails provided." },
        { status: 400 }
      );
    }

    // Multi-tenant-safe reply-to:
    // - if body.replyTo is valid, use that
    // - otherwise, first recipient
    let replyTo: string | undefined;
    if (isValidEmail(body.replyTo)) {
      replyTo = (body.replyTo as string).trim();
    } else if (recipients.length > 0) {
      replyTo = recipients[0];
    }

    const now = new Date();
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // New leads in last 24h
    const newLeads = await prisma.lead.findMany({
      where: {
      NOT: { email: { startsWith: "retired-" } },
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    const totalLeadsToday = newLeads.length;

    // Global status snapshot
    const [cold, warm, hot, readyToBuy] = await Promise.all([
      prisma.lead.count({ where: { leadStatus: "cold" } }),
      prisma.lead.count({ where: { leadStatus: "warm" } }),
      prisma.lead.count({ where: { leadStatus: "hot" } }),
      prisma.lead.count({ where: { leadStatus: "readyToBuy" } }),
    ]);

    const avgScoreResult = await prisma.lead.aggregate({
      _avg: { leadScore: true },
    });

    const avgScore = Math.round(avgScoreResult._avg.leadScore ?? 0);

    // Top 5 hot / ready leads by score
    const priorityLeads = await prisma.lead.findMany({
      where: {
      NOT: { email: { startsWith: "retired-" } },
        leadStatus: { in: ["hot", "readyToBuy"] },
      },
      orderBy: [
        { leadScore: "desc" },
        { createdAt: "desc" },
      ],
      take: 5,
    });

    const lines: string[] = [];

    lines.push("Infinity AI Workforce — Daily Summary");
    lines.push("--------------------------------------");
    lines.push(`Date: ${now.toLocaleDateString()}`);
    lines.push("");

    // New leads section
    lines.push(`New leads in last 24 hours: ${totalLeadsToday}`);
    if (totalLeadsToday > 0) {
      lines.push("");
      lines.push("Recent leads:");
      for (const lead of newLeads) {
        const label =
          lead.name ||
          lead.email ||
          lead.phone ||
          "Unnamed lead";
        const score = lead.leadScore ?? 0;
        const status = lead.leadStatus ?? "cold";
        const source = lead.source ?? "unknown";
        lines.push(
          `- ${label} | Score: ${score} | Status: ${status} | Source: ${source}`
        );
      }
    }
    lines.push("");

    // Pipeline snapshot
    lines.push("Pipeline snapshot (all leads):");
    lines.push(`- Cold:         ${cold}`);
    lines.push(`- Warm:         ${warm}`);
    lines.push(`- Hot:          ${hot}`);
    lines.push(`- Ready-To-Buy: ${readyToBuy}`);
    lines.push("");
    lines.push(`Average lead score: ${avgScore} / 100`);
    lines.push("");

    // Priority leads
    if (priorityLeads.length > 0) {
      lines.push("Top priority leads (Hot / Ready-To-Buy):");
      for (const lead of priorityLeads) {
        const label =
          lead.name ||
          lead.email ||
          lead.phone ||
          "Unnamed lead";
        const score = lead.leadScore ?? 0;
        const status = lead.leadStatus ?? "hot";
        const source = lead.source ?? "unknown";
        lines.push(
          `- ${label} | Score: ${score} | Status: ${status} | Source: ${source}`
        );
      }
      lines.push("");
      lines.push("👉 These are your best follow-up opportunities right now.");
      lines.push("");
    }

    lines.push(
      "Log into your Infinity AI Workforce dashboard for full analytics, transcripts, and AI-powered follow-ups."
    );

    const textBody = lines.join("\n");

    const from =
      process.env.RESEND_FROM_EMAIL ||
      "Infinity AI Workforce <no-reply@mynewinfinityai.com>";

    const leadCtx = { name: (body?.name ?? "there"), email: (body?.to ?? body?.email ?? "") };
    const subjectBase = "Infinity AI Workforce — Daily Summary";
    const subject2 = applyLeadTemplate(subjectBase, leadCtx);
    const text2 = applyLeadTemplate(textBody, leadCtx);
    const result = await resend.emails.send({
      from,
      to: recipients,
      subject: subject2,
      text: text2,
      replyTo,
      headers: {
        "X-InfinityAI-Report": "daily",
      },
    });

    if ((result as any)?.error) {
      console.error("[daily-report] Resend error:", (result as any).error);
      return NextResponse.json(
        {
          error: "Failed to send daily report via Resend.",
          details: (result as any).error,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Daily summary queued for sending.",
        recipients,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("[daily-report] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to process daily report." },
      { status: 500 }
    );
  }
}
