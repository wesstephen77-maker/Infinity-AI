import { NextResponse } from "next/server";
import { twilioClient, sendSms } from "@/lib/twilioClient";
import { flags } from "@/lib/workforce/flags";

function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function POST(req: Request) {
  // Feature flag gate (prod safety)
  if (!flags.sms) {
    return NextResponse.json(
      { ok: false, error: "SMS is temporarily disabled." },
      { status: 403 }
    );
  }

  try {
    const { to, body } = await req.json();

    if (!to || typeof to !== "string") return jsonError("Missing 'to'", 400);
    if (!body || typeof body !== "string") return jsonError("Missing 'body'", 400);

    // Hard checks so we don't silently "succeed"
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      return jsonError("Twilio env missing: TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN", 500);
    }
    if (!process.env.TWILIO_SMS_FROM) {
      return jsonError("Twilio env missing: TWILIO_SMS_FROM", 500);
    }
    if (!twilioClient) {
      return jsonError("Twilio client not initialized (check env vars)", 500);
    }

    // Use your helper (keeps all Twilio logic in one place)
    await sendSms(to, body);

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return jsonError(e?.message || "SMS send failed");
  }
}