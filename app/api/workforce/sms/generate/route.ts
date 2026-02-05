import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { generateAiMessage } from "@/lib/workforce/ai/generate";
import { buildInjectedContext } from "@/lib/workforce/ai/prompt";
import type { ComposeContext } from "@/lib/workforce/ai/types";

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = requireUserId(session);
  if (!userId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as any;
    const debug = Boolean(body.debug);

    const prompt = String(body.prompt || "").trim();
    const guidanceRaw = String(body.guidance || body.extraGuidance || "").trim();
    if (!prompt) {
      return NextResponse.json({ ok: false, error: "Missing prompt" }, { status: 400 });
    }

    // Base ctx from caller
    const ctx: ComposeContext = {
      box: (body.box || "unknown") as any,
      channel: "sms",
      intent: body.intent ? String(body.intent) : null,

      leadId: body.leadId ? String(body.leadId) : null,
      name: body.name ? String(body.name) : null,
      email: body.email ? String(body.email) : null,
      phone: body.phone ? String(body.phone) : null,
      threadId: body.threadId ? String(body.threadId) : null,

      appointmentTitle: body.appointmentTitle ? String(body.appointmentTitle) : null,
      appointmentStartISO: body.appointmentStartISO ? String(body.appointmentStartISO) : null,
      offsetMinutes: typeof body.offsetMinutes === "number" ? body.offsetMinutes : null,

      leadStage: body.leadStage ? String(body.leadStage) : null,
      lastInboundText: body.lastInboundText ? String(body.lastInboundText) : null,
    };

    // ------------------------------------------------------------
    // Intent override: "touching base" should NOT be forced into
    // appointment language just because it came from appointments.
    // (Production-safe: affects generation text only.)
    // ------------------------------------------------------------
    const intentNorm = String(ctx.intent || "").toLowerCase().trim();

    // Use a derived ctx/prompt for AI generation so we don't mutate original ctx used elsewhere.
    const aiCtx: ComposeContext = { ...ctx };
    let aiPrompt = prompt;

    // Apply optional guidance (UI: Extra Guidance). This should influence the message in ALL modes.
    if (guidanceRaw) {
      aiPrompt = aiPrompt + "\n\nMANDATORY EXTRA GUIDANCE (must be included naturally): " + guidanceRaw;
    }

    if (intentNorm === "touching base" || intentNorm.includes("touching base")) {
      // 1) Remove appointment bias from context
      (aiCtx as any).appointmentTitle = null;
      (aiCtx as any).appointmentStartISO = null;
      (aiCtx as any).offsetMinutes = null;

      // 2) Don't let box="appointments" force appointment constraints in the brain
      if (String((aiCtx as any).box || "") === "appointments") {
        (aiCtx as any).box = "leads";
      }

      // 3) Override prompt if caller accidentally passed appointment-ish wording
      aiPrompt =
        `Write a friendly, human, non-appointment-specific SMS to touch base with ` +
        `${aiCtx.name ? aiCtx.name : "the customer"}. ` +
        `Keep it short (1–2 sentences). ` +
        `Do NOT mention appointments or scheduling unless the customer explicitly mentioned it. ` +
        `End with a simple question like "How's everything going?" or "Anything I can help with?"`;
    }

    // Fill business fields from profile if missing
    try {
      const sessionEmail =
        typeof (session as any)?.user?.email === "string"
          ? String((session as any).user.email).trim()
          : "";
      const prof = await getActiveWorkforceProfile(sessionEmail);
      if (prof) {
        // 🔒 WorkforceProfile is authoritative for this user (prevents sticky defaults like "Infinity AI Workforce")
        const pn = (prof as any)?.businessName ? String((prof as any).businessName).trim() : "";
        const pa = (prof as any)?.about ? String((prof as any).about).trim() : "";
        if (pn) aiCtx.businessName = pn;
        if (pa) aiCtx.businessAbout = pa;
      }

    } catch {
      // ignore
    }

    const injected = debug ? buildInjectedContext({ ...aiCtx, channel: "sms" } as any) : null;

    const out = await generateAiMessage({
      channel: "sms",
      ctx: aiCtx,
      prompt: aiPrompt,
      goal: body.goal ? String(body.goal) : "Write a concise, natural business SMS.",
      temperature: typeof body.temperature === "number" ? body.temperature : 0.3,
    });

    if (!out.ok) {
      return NextResponse.json({ ok: false, error: "AI generation failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, body: out.body, debug: debug || false, debugCtx: debug ? aiCtx : null, debugInjected: debug ? injected : null, debugRaw: debug ? ((out as any).raw || null) : null });} catch (err: any) {
    console.error("[SMS-GENERATE] Error:", err);
    return NextResponse.json({ ok: false, error: err?.message || "Failed" }, { status: 500 });
  }
}
