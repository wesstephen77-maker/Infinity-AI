import { NextResponse } from "next/server";
import { generateAiMessage } from "@/lib/workforce/ai/generate";
import { buildInjectedContext } from "@/lib/workforce/ai/prompt";
import type { ComposeContext, Channel } from "@/lib/workforce/ai/types";
import { sendSms } from "@/lib/twilioClient";
import { normalizeUsE164 } from "@/lib/workforce/phone";

function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

// Dev-gated AI test endpoint (safe for prod deploy because it requires a secret header)
export async function POST(req: Request) {
  try {
    const devSecret = process.env.INFINITY_DEV_SECRET || "dev-secret-change-me";
    const provided = req.headers.get("x-infinityai-dev-secret") || "";
    if (provided !== devSecret) return jsonError("Forbidden", 403);

    const body = (await req.json().catch(() => ({}))) as any;

    const channel = (String(body.channel || "sms") as Channel);
    const prompt = String(body.prompt || "").trim();
    if (!prompt) return jsonError("Missing prompt", 400);

    const ctx: ComposeContext = {
      box: (body.box || "unknown") as any,
      channel,
      intent: body.intent ? String(body.intent) : null,

      name: body.name ? String(body.name) : null,
      email: body.email ? String(body.email) : null,
      phone: body.phone ? String(body.phone) : null,
      leadId: body.leadId ? String(body.leadId) : null,
      threadId: body.threadId ? String(body.threadId) : null,

      businessName: body.businessName ? String(body.businessName) : null,
      businessIndustry: body.businessIndustry ? String(body.businessIndustry) : null,
      businessAbout: body.businessAbout ? String(body.businessAbout) : null,

      // optional SMS/appointments extras (safe if types include them; ignored otherwise)
      ...(body.appointmentTitle ? { appointmentTitle: String(body.appointmentTitle) } : {}),
      ...(body.offsetMinutes != null && String(body.offsetMinutes).trim() !== ""
        ? { offsetMinutes: Number(body.offsetMinutes) }
        : {}),
      ...((body.lastInboundText || body.lastMessage)
        ? { lastInboundText: String(body.lastInboundText || body.lastMessage) }
        : {}),
      ...(body.leadStage ? { leadStage: String(body.leadStage) } : {}),
    } as any;
    const debug = Boolean(body.debug);
    const injected = debug ? buildInjectedContext({ ...ctx, channel } as any) : null;
const out = await generateAiMessage({
      channel,
      ctx,
      prompt,
      temperature: typeof body.temperature === "number" ? body.temperature : 0.4,
      goal: body.goal ? String(body.goal) : undefined,
      userPrompt: body.userPrompt,
    });

    if (!out.ok) return jsonError("AI generation failed", 500);

    // Optional: actually send SMS
    const send = Boolean(body.send);
    let sent = false;

    if (send && channel === "sms") {
      const toRaw = String(ctx.phone || "").trim();
      const to = normalizeUsE164(toRaw);
      if (!to) return jsonError("Invalid phone", 400);

      await sendSms(to, out.body);
      sent = true;
    }

    return NextResponse.json({
      ok: true,
      channel,
      subject: out.subject || null,
      body: out.body,
      sent,
      debug: debug || false,
      debugInjected: debug ? injected : null,
      debugRaw: debug ? ((out as any).raw || null) : null,
    });
  } catch (e: any) {
    return jsonError(e?.message || "Dev AI test failed", 500);
  }
}
