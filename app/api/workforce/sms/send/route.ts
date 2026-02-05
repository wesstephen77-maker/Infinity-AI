import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeUsDigits10, normalizeUsE164 } from "@/lib/workforce/phone";
import { sendSms } from "@/lib/twilioClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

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
    const body = await req.json().catch(() => ({}));
    const phoneRaw: string | undefined = body.phone;
    const message: string | undefined = body.message;
    const leadId: string | undefined = body.leadId ? String(body.leadId) : undefined;

    const phoneStr = (typeof phoneRaw === "string" ? phoneRaw : "").trim();
    const phoneDigits10 = phoneStr ? normalizeUsDigits10(phoneStr) : "";
    const toE164 = phoneStr ? normalizeUsE164(phoneStr) : "";

    if (!phoneDigits10 || !toE164) {
      return NextResponse.json({ ok: false, error: "Invalid phone number" }, { status: 400 });
    }

    if (!message) {
      return NextResponse.json({ ok: false, error: "Missing message text" }, { status: 400 });
    }

    // 🔒 Respect SMS opt-out (scoped to this user)
    const lead = leadId
      ? await prisma.lead.findFirst({
          where: { id: leadId, userId },
          select: { id: true, smsOptOut: true },
        })
      : await prisma.lead.findFirst({
          where: { userId, phone: phoneDigits10 },
          select: { id: true, smsOptOut: true },
        });

    if (lead?.smsOptOut) {
      return NextResponse.json(
        { ok: false, skipped: true, reason: "Lead has opted out of SMS." },
        { status: 200 }
      );
    }

    await sendSms(toE164, message);

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[SMS-SEND] Error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to send SMS." },
      { status: 500 }
    );
  }
}
