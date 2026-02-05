import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import type { ComposeContext } from "@/lib/workforce/ai/types";
import { generateAiMessage } from "@/lib/workforce/ai/generate";

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

function enforceStandardEmailSignature(body: string, businessName: string, businessPhone?: string) {
  const bn = String(businessName || "Infinity AI Workforce").trim() || "Infinity AI Workforce";
  const phone = String(businessPhone || "").trim();

  // Strip common sign-offs at the END (keeps the main email intact)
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
  const session = await getServerSession(authOptions);
  const userId = requireUserId(session);
  if (!userId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));

    const leadIds: string[] | undefined = body.leadIds;
    const mode: "reengage" | "promo" | undefined = body.mode;
    const template: "checkin" | "offer" | "update" | undefined = body.template;
    const note: string | undefined = body.note;

    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ ok: false, error: "leadIds array is required" }, { status: 400 });
    }
    if (!mode) {
      return NextResponse.json({ ok: false, error: "mode is required" }, { status: 400 });
    }

    // Pull only THIS USER's leads
    const leads = await prisma.lead.findMany({
      where: {
        userId,
        NOT: { email: { startsWith: "retired-" } },
        id: { in: leadIds.slice(0, 10) },
      },
      select: {
        name: true,
        email: true,
        source: true,
        leadStatus: true,
        leadScore: true,
      },
    });

    const sampleSummary =
      leads.length === 0
        ? "No lead details available."
        : leads
            .map((l, idx) => {
              const name = l.name || "Unknown";
              const status = l.leadStatus || "cold";
              const score = l.leadScore ?? 0;
              const source = l.source || "unknown source";
              return `${idx + 1}. ${name} — status: ${status}, score: ${score}, source: ${source}`;
            })
            .join("\n");

    const modeLabel =
      mode === "promo" ? "promotion / special offer email" : "re-engagement / check-in email";

    const templateLabel =
      template === "offer"
        ? "Special offer / limited-time promotion"
        : template === "update"
        ? "Update about what's new with our service"
        : "Friendly check-in / touch-base";

    const extraNote = note?.trim()
      ? `Extra instructions from the user:\n${note.trim()}`
      : "No extra instructions.";

    // Date anchor (prevents drift)
    const now = new Date();
    const currentYear = now.getFullYear();
    const todayISO = now.toISOString().slice(0, 10);

    // Business profile context
    let businessName = "";
    let businessIndustry = "";
    let businessAbout = "";
    let businessPhone = "";
    try {
      const prof = await getActiveWorkforceProfile(userId);
      if (prof) {
        businessName = (prof as any)?.businessName ? String((prof as any).businessName).trim() : "";
        businessIndustry = (prof as any)?.industry ? String((prof as any).industry).trim() : "";
        businessAbout = (prof as any)?.about ? String((prof as any).about).trim() : "";
        businessPhone = (prof as any)?.phone ? String((prof as any).phone).trim() : "";
      }
    } catch {
      // ignore profile load errors
    }

    const ctx: ComposeContext = {
      channel: "email",
      box: "analytics",
      intent: `bulk-email:${mode}:${template || "checkin"}`,
      businessName: businessName || "Infinity AI Workforce",
      businessIndustry: businessIndustry || "",
      businessAbout: businessAbout || "",
      // Placeholder recipient context (bulk template)
      name: "{{name}}",
      email: "{{email}}",
    };

    const goal = `Bulk email template (${modeLabel}) — ${templateLabel}`;

    const out = await generateAiMessage({
      channel: "email",
      ctx,
      goal,
      userPrompt: [
        `You are writing ONE reusable ${modeLabel} template that will be personalized per lead later.`,
        `Template style: ${templateLabel}`,
        "",
        "Leads (sample summary):",
        sampleSummary,
        "",
        extraNote,
        "",
        "Requirements:",
        "- Provide a strong, concise subject line (no emojis).",
        '- Use a neutral greeting like "Hey {{name}}" and KEEP {{name}} as a placeholder.',
        "- Body should be friendly, professional, and 2–5 short paragraphs max.",
        "- One clear CTA near the end.",
        "- Do NOT use the word \"patient\". Use \"contact\".",
        "",
        `TODAY (ISO): ${todayISO}`,
        `CURRENT YEAR: ${currentYear}`,
        "Hard rule: If you mention the year (e.g., 'Happy New Year'), it MUST match CURRENT YEAR.",
      ].join("\n"),
    });

    let subject = (out.subject || "").toString().trim();
    let genBody = (out.text || "").toString().trim();

    if (!subject) {
      subject =
        mode === "promo"
          ? "A special offer for you"
          : "Quick check-in";
    }

    if (!genBody) {
      genBody =
        "Hey {{name}},\n\nJust wanted to touch base and see how things are going. If now is a better time to move forward, hit reply and we’ll help you get set up.\n\nTalk soon,\nInfinity AI Workforce";
    }

    // Ensure what the UI shows is the final send-ready body
    genBody = enforceStandardEmailSignature(genBody, businessName || "Infinity AI Workforce", businessPhone);

    return NextResponse.json({ ok: true, subject, body: genBody });
  } catch (err: any) {
    console.error("[bulk-email/generate] error:", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
