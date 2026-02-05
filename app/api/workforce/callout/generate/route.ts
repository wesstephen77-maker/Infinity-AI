import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateAiMessage } from "@/lib/workforce/ai/generate";

type Body = {
  leadId?: string | null;
  name?: string | null;
  phone?: string | null;
  callType?: string | null;     // "Appointment reminder", etc.
  guidance?: string | null;     // optional operator guidance
  instruction?: string | null;  // optional "AI + Instruction" text
  lastInboundText?: string | null;
};

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

function digitsOnly(s: string) {
  return (s || "").toString().replace(/[^\d]/g, "");
}

function normalizePhone(input: string) {
  const t = (input || "").toString().trim();
  if (!t) return "";
  if (t.startsWith("+")) return "+" + t.slice(1).replace(/[^\d]/g, "");
  return t.replace(/[^\d]/g, "");
}

function chooseBox(callType: string, lastInboundText: string) {
  const ct = (callType || "").toLowerCase();
  if (ct.includes("appointment") || ct.includes("reschedule") || ct.includes("no-show")) return "appointments";
  if ((lastInboundText || "").trim()) return "unified_inbox";
  return "general";
}

export async function POST(req: NextRequest) {
  const debug = req.nextUrl.searchParams.get("debug") === "1";
  const session = await getServerSession(authOptions);

  // Prefer session.user.id when present; otherwise fall back to email -> DB lookup.
  let userId = requireUserId(session);
  const userEmail = String((session as any)?.user?.email || "").trim();

  if (!userId && userEmail) {
    try {
      const u = await prisma.user.findUnique({
        where: { email: userEmail },
        select: { id: true },
      });
      userId = u?.id ? String(u.id) : null;
    } catch (e) {
      // ignore lookup errors; we'll still fail auth below
    }
  }

  if (!userId) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as Body;

    let leadId = body.leadId ? String(body.leadId) : "";
    let name = body.name ? String(body.name) : "";
    let phoneRaw = body.phone ? String(body.phone) : "";

    // If leadId provided, verify ownership + canonicalize name/phone from DB
    if (leadId) {
      const lead = await prisma.lead.findFirst({
        where: { id: leadId, userId },
        select: { id: true, name: true, phone: true },
      });
            if (!lead) {
        // Don’t block callout generation if leadId doesn’t resolve under this user.
        // Fall back to provided payload name/phone and continue.
        leadId = "";
      } else {

        name = lead.name ? String(lead.name) : name;
        phoneRaw = lead.phone ? String(lead.phone) : phoneRaw;
      }

      // If leadId didn’t resolve, we proceed using the payload fields.
    }

    const phone = normalizePhone(phoneRaw);
    if (!phone) return NextResponse.json({ ok: false, error: "Missing phone" }, { status: 400 });

    // Pull Tier 1 profile (authoritative business context)
    const userEmail = String((session as any)?.user?.email || "").trim();
    const profile = userEmail
      ? await prisma.workforceProfile.findUnique({
          where: { userEmail },
          select: {
            businessName: true,
            industry: true,
            about: true,
            companyPhone: true,
            companyEmail: true,
            hoursOfOperation: true,
            aiVoice: true,
            aiPersonality: true,
          },
        })
      : null;

    const callType = (body.callType || "").toString().trim() || "General follow-up";
    const guidance = (body.guidance || "").toString().trim();
    const instruction = (body.instruction || "").toString().trim();
    const lastInboundText = (body.lastInboundText || "").toString().trim();

    const box = chooseBox(callType, lastInboundText);

    const operatorPrompt = [
      `Call Type: ${callType}`,
      guidance ? `Extra Guidance: ${guidance}` : "",
      instruction ? `Instruction: ${instruction}` : "",
      lastInboundText ? `Last inbound message: ${lastInboundText}` : "",
      "Write a short spoken callout script for a real human-sounding office assistant.",
      "Keep it tight, clear, polite. If scheduling/rescheduling is involved, ask for preferred time windows.",
    ]
      .filter(Boolean)
      .join("\n");

    const ctx: any = {
      // lead context
      leadId: leadId || null,
      name: name || null,
      phone: digitsOnly(phone) || null,

      // business context (Tier 1)
      businessName: profile?.businessName || null,
      businessIndustry: (profile as any)?.industry ? String((profile as any).industry).trim() : null,
      businessAbout: profile?.about || null,
companyPhone: profile?.companyPhone || null,
      companyEmail: profile?.companyEmail || null,
      hoursOfOperation: profile?.hoursOfOperation || null,
      aiVoice: profile?.aiVoice || null,
      aiPersonality: profile?.aiPersonality || null,

      // AI brain routing
      box,
      intent: callType,
      lastInboundText: lastInboundText || null,
    };

    const ai = await generateAiMessage({
      channel: "callout",
      ctx,
      prompt: operatorPrompt,
      temperature: 0.4,
    });

    if (!ai?.ok || !String(ai.body || "").trim()) {
      return NextResponse.json({ ok: false, error: "AI generation failed" }, { status: 500 });
    }

    const script = String(ai.body || "").trim();
    return NextResponse.json(debug ? { ok: true, script, raw: ai.raw || null, ctx } : { ok: true, script });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Failed generating callout script" },
      { status: 500 }
    );
  }
}
