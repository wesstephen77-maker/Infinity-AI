import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import type { ComposeContext } from "@/lib/workforce/ai/types";
import { generateAiMessage } from "@/lib/workforce/ai/generate";

function normalizeMode(mode: string): "office" | "reengage" | "promo" | "followup" {
  const m = String(mode || "").trim().toLowerCase();
  if (m === "reengage") return "reengage";
  if (m === "promo") return "promo";
  if (m === "followup") return "followup";
  return "office";
}

function normalizeTemplate(tpl: string): "checkin" | "offer" | "update" | "followup" {
  const t = String(tpl || "").trim().toLowerCase();
  if (t === "offer") return "offer";
  if (t === "update") return "update";
  if (t === "followup") return "followup";
  return "checkin";
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id ? String((session as any).user.id).trim() : "";
  const sessionEmail = (session as any)?.user?.email ? String((session as any).user.email).trim() : "";

  if (!userId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = normalizeMode(body.mode);
    const template = normalizeTemplate(body.template);
    const note = String(body.note || "").trim();

    // ✅ Profile is EMAIL-scoped (matches the SMS fix)
    let businessName = "";
    let businessIndustry = "";
    let businessAbout = "";
    try {
      if (sessionEmail) {
        const prof = await getActiveWorkforceProfile(sessionEmail);
        if (prof) {
          businessName = (prof as any)?.businessName ? String((prof as any).businessName).trim() : "";
          businessIndustry = (prof as any)?.industry ? String((prof as any).industry).trim() : "";
          businessAbout = (prof as any)?.about ? String((prof as any).about).trim() : "";
        }
      }
    } catch {
      // ignore
    }

    // Date anchors (prevents drift)
    const now = new Date();
    const currentYear = now.getFullYear();
    const todayISO = now.toISOString().slice(0, 10);

    const modeLabel =
      mode === "promo"
        ? "promotion / special offer email"
        : mode === "followup"
        ? "follow-up email"
        : mode === "reengage"
        ? "re-engagement / check-in email"
        : "general office outreach email";

    const templateLabel =
      template === "offer"
        ? "Special offer / limited-time promotion"
        : template === "update"
        ? "Update about what's new with our service"
        : template === "followup"
        ? "Follow-up after no response"
        : "Friendly check-in / touch-base";

    const ctx: ComposeContext = {
      channel: "email",
      intent: `office-bulk-email:${mode}:${template}`,
      businessName: businessName || "Infinity AI Workforce",
      businessIndustry,
      businessAbout,
      name: "{{name}}",
      email: "{{email}}",
    };

    const goal = `Office bulk email template (${modeLabel}) — ${templateLabel}`;

    const out = await generateAiMessage({
      channel: "email",
      ctx,
      goal,
      userPrompt: [
        `You are writing ONE reusable ${modeLabel} template that will be personalized per lead later.`,
        `Template style: ${templateLabel}`,
        "",
        note ? `Extra instructions from the user:\n${note}` : "No extra instructions.",
        "",
        "Requirements:",
        "- Provide a strong, concise subject line (no emojis).",
        '- Use a neutral greeting like "Hey there," or "Hi there,".',
        '- Do NOT use names or placeholders in the greeting (this is a bulk email).',
        "- Body should be friendly, professional, and 2–5 short paragraphs max.",
        "- One clear CTA near the end.",
        '- Do NOT use the word "patient". Use "contact".',
        "",
        `TODAY (ISO): ${todayISO}`,
        `CURRENT YEAR: ${currentYear}`,
        "Hard rule: If you mention the year, it MUST match CURRENT YEAR.",
      ].join("\n"),
    });

    let subject = String((out as any)?.subject || "").trim();
    let genBody = String((out as any)?.text || "").trim();

    if (!subject) subject = template === "offer" ? "A special offer for you" : "Quick check-in";
    if (!genBody) {
      genBody =
        "Hey {{name}},\n\nJust wanted to touch base and see how things are going. If now is a better time to move forward, hit reply and we’ll help you get set up.\n\nTalk soon,\n" +
        (businessName || "Infinity AI Workforce");
    }

    return NextResponse.json({ ok: true, subject, body: genBody });
  } catch (err: any) {
    console.error("[office/bulk-email/generate] error:", err);
    return NextResponse.json({ ok: false, error: err?.message || "Internal server error" }, { status: 500 });
  }
}
