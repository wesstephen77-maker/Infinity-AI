import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { buildInjectedContext } from "@/lib/workforce/ai/prompt";
import type { ComposeContext } from "@/lib/workforce/ai/types";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = requireUserId(session);
  if (!userId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    // Business context (deterministic)
    let businessName = "";
    let businessIndustry = "";
    let businessAbout = "";
    try {
      const prof = await getActiveWorkforceProfile(userId);
      if (prof) {
        businessName = (prof as any)?.businessName ? String((prof as any).businessName).trim() : "";
        businessIndustry = (prof as any)?.industry ? String((prof as any).industry).trim() : "";
        businessAbout = (prof as any)?.about ? String((prof as any).about).trim() : "";
      }
    } catch {
      // ignore
    }

    const leads = await prisma.lead.findMany({
      where: {
        userId,
        NOT: { email: { startsWith: "retired-" } },
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      include: {
        leadEmails: {
          where: { direction: "inbound" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    const scored = leads.filter((l) => (l.leadScore ?? 0) > 0);
    const summary = {
      totalLeads: leads.length,
      statusCounts: {
        cold: leads.filter((l) => l.leadStatus === "cold").length,
        warm: leads.filter((l) => l.leadStatus === "warm").length,
        hot: leads.filter((l) => l.leadStatus === "hot").length,
        readyToBuy: leads.filter((l) => l.leadStatus === "readyToBuy").length,
      },
      avgScore: scored.reduce((sum, l) => sum + (l.leadScore ?? 0), 0) / (scored.length || 1),
    };

    const condensedLeads = leads.slice(0, 30).map((l) => ({
      id: l.id,
      email: l.email,
      score: l.leadScore,
      status: l.leadStatus,
      lastContactType: l.lastContactType,
      lastInboundEmailSnippet: l.leadEmails[0]?.body?.slice(0, 200) ?? null,
    }));

    const ctx: ComposeContext = {
      channel: "email",
      box: "analytics",
      intent: "daily insights",
      businessName: businessName || "Infinity AI Workforce",
      businessIndustry: businessIndustry || "",
      businessAbout: businessAbout || "",
    };
    const injected = buildInjectedContext(ctx);

    const prompt = `
${injected}

INSIGHTS CONTEXT:
- Write 5–7 bullet points.
- Concise, executive tone.
- Do NOT use the word "patient". Use "contact".
- Include 2–3 concrete next actions.

Summary:
${JSON.stringify(summary, null, 2)}

Sample leads:
${JSON.stringify(condensedLeads, null, 2)}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
    });

    const text = completion.choices[0]?.message?.content ?? "";
    return NextResponse.json({ insights: text });
  } catch (error: any) {
    console.error("[workforce/insights] Error:", error);
    return NextResponse.json({ error: "Failed to generate insights" }, { status: 500 });
  }
}
