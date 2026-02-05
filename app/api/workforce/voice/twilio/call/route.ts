import { NextRequest, NextResponse } from "next/server";
import { createOutboundCall } from "@/lib/twilioClient";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const to: string | undefined = body.to;

    if (!to) {
      return NextResponse.json(
        { ok: false, error: "Missing 'to' phone number in body." },
        { status: 400 }
      );
    }

    const origin = req.nextUrl.origin;
    const twimlUrl = `${origin}/api/workforce/voice/twilio/inbound`;

    await createOutboundCall(to, twimlUrl);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[workforce/voice/twilio/call] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to create outbound call" },
      { status: 500 }
    );
  }
}
