import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeUsDigits10, normalizeUsE164 } from "@/lib/workforce/phone";
import { createOutboundCall } from "@/lib/twilioClient";
import { digitsOnly, resolveLeadIdForPhone, logCallTranscript } from "@/lib/workforce/calls";

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = requireUserId(session);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const debug = req.nextUrl.searchParams.get("debug") === "1";
  console.log("[workforce/outbound-call] PUBLIC_APP_URL=", process.env.PUBLIC_APP_URL);
  try {
    const body = await req.json();

    const leadId: string | undefined = body.leadId;
    const name: string | undefined = body.name;
    const phone: string | undefined = body.phone;
    const phoneRaw = (typeof phone === "string" ? phone : "").trim();
    const phoneDigits10 = phoneRaw ? normalizeUsDigits10(phoneRaw) : "";
    const toE164 = phoneRaw ? normalizeUsE164(phoneRaw) : "";
    const email: string | undefined = body.email;
    const source: string | undefined = body.source;
    const note: string | undefined = (body.note ?? body.notes ?? body.script ?? body.intent);

        if (!phoneDigits10 || !toE164) {
      return NextResponse.json(
        { error: "Missing or invalid phone number for outbound call." },
        { status: 400 }
      );
    }

    console.log("[workforce/outbound-call] Outbound AI call requested:", {
      leadId,
      name,
      phone: phoneDigits10,
      email,
      source,
      note,
    });

    // 👇 Use a public HTTPS base URL for Twilio (no localhost)
    const baseUrl = (process.env.PUBLIC_APP_URL || "").trim();

    if (!baseUrl) {
      return NextResponse.json(
        {
          error:
            "PUBLIC_APP_URL is required for outbound calls so Twilio can reach your webhook. Set it to your public https domain (or ngrok URL in dev).",
        },
        { status: 400 }
      );
    }

    if (debug) {
      return NextResponse.json(
        {
          ok: true,
          debug: {
            PUBLIC_APP_URL: process.env.PUBLIC_APP_URL || null,
            computedOrigin: req.nextUrl.origin,
            computedBaseUrl: baseUrl,
          },
        },
        { status: 200 }
      );
    }
    const phoneDigits = phoneDigits10;
    const resolvedLeadIdForTwiml =
      (leadId && String(leadId).trim()) ? String(leadId).trim() : null;

    const safeNote = (note || "").toString().trim();
    const noteShort = safeNote.length > 900 ? (safeNote.slice(0, 900) + "…") : safeNote;

    const twimlUrl = `${baseUrl}/api/workforce/voice/twilio/inbound?phone=${encodeURIComponent(
      phoneDigits
    )}${resolvedLeadIdForTwiml ? `&leadId=${encodeURIComponent(resolvedLeadIdForTwiml)}` : ""}${noteShort ? `&note=${encodeURIComponent(noteShort)}` : ""}`;
// Log outbound call initiation
    try {
      const resolvedLeadId =
        (leadId && String(leadId).trim()) ? String(leadId).trim() : (
          (await prisma.lead.findFirst({ where: { userId, phone: phoneDigits10 }, select: { id: true } }))?.id
        ) || (await resolveLeadIdForPhone(userId, phoneDigits10));

      if (resolvedLeadId) {
        await logCallTranscript({
          userId,
          leadId: resolvedLeadId,
          direction: "outbound",
          phone: phoneDigits10,
          text: `Outbound call initiated. To: ${phoneDigits10}` + (name ? ` Name: ${name}` : "") + (noteShort ? `\n\nCall instructions:\n${noteShort}` : ""),
        });
      }
    } catch (e) {
      console.error("[workforce/outbound-call] Failed to log outbound call:", e);
    }

        await createOutboundCall(toE164, twimlUrl);

    return NextResponse.json(
      {
        success: true,
        message:
          "Outbound AI call trigger received and sent to Twilio. Make sure PUBLIC_APP_URL is a public https URL.",
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("[workforce/outbound-call] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to trigger outbound AI call." },
      { status: 500 }
    );
  }
}
