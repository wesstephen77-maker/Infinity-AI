import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { flags } from "@/lib/workforce/flags";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { buildInjectedContext } from "@/lib/workforce/ai/prompt";
import type { ComposeContext } from "@/lib/workforce/ai/types";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

type FollowupItem = {
  leadId: string;
  name: string;
  email: string | null;
  reason: string;
};

type FollowupsResponse = {
  call: FollowupItem[];
  email: FollowupItem[];
  reengage: FollowupItem[];
};

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

export async function GET(req: NextRequest) {
  // Feature flag gate (prod safety)
  if (!flags.followups) {
    return NextResponse.json(
      { ok: false, error: "Follow-ups are temporarily disabled." },
      { status: 403 }
    );
  }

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
    });

    if (leads.length === 0) {
      const empty: FollowupsResponse = { call: [], email: [], reengage: [] };
      return NextResponse.json(empty);
    }

    const condensed = leads.slice(0, 100).map((l) => ({
      id: l.id,
      name: l.name,
      email: l.email,
      phone: l.phone,
      leadScore: l.leadScore,
      leadStatus: l.leadStatus,
      lastContactAt: l.lastContactAt,
      lastContactType: l.lastContactType,
    }));

    const ctx: ComposeContext = {
      channel: "email",
      box: "analytics",
      intent: "prioritize follow-ups",
      businessName: businessName || "Infinity AI Workforce",
      businessIndustry: businessIndustry || "",
      businessAbout: businessAbout || "",
    };
    const injected = buildInjectedContext(ctx);

    const prompt = `
${injected}

FOLLOW-UP PLANNING CONTEXT:
- You are prioritizing the business owner’s next actions.
- Output MUST be strict JSON only.
- Do NOT use the word "patient". Use "contact".

You are helping prioritize follow-ups for Infinity AI Workforce.

You will be given a list of leads with:
- id, name, email, phone
- leadScore (0-100)
- leadStatus ("cold" | "warm" | "hot" | "readyToBuy")
- lastContactAt
- lastContactType ("call" | "email-inbound" | "email-outbound" | null)

Return a single JSON object only (no extra text) with this structure:
{
  "call": [
    { "leadId": string, "name": string, "email": string | null, "reason": string }
  ],
  "email": [
    { "leadId": string, "name": string, "email": string | null, "reason": string }
  ],
  "reengage": [
    { "leadId": string, "name": string, "email": string | null, "reason": string }
  ]
}

Guidelines:
- "call": prioritize readyToBuy or high-score hot leads (score > 75) with recent activity.
- "email": prioritize warm or hot leads (score 50-80) who have not been contacted recently.
- "reengage": cold or older leads where a nudge might bring them back.
- Reasons must reference metadata (score/status/last contact), not generic fluff.

Leads:
${JSON.stringify(condensed, null, 2)}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("Empty followups response");

    let parsed: FollowupsResponse;
    try {
      parsed = JSON.parse(content);
    } catch (err) {
      console.error("[workforce/followups] JSON parse error:", content);
      throw err;
    }

    return NextResponse.json(parsed);
  } catch (error: any) {
    console.error("[workforce/followups] Error:", error);
    return NextResponse.json({ error: "Failed to generate follow-ups" }, { status: 500 });
  }
}
