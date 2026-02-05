import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { normalizeUsDigits10, normalizeUsE164 } from "@/lib/workforce/phone";

const STOP_KEYWORDS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"];

async function resolveUserIdForInboundTo(toRaw: string | null): Promise<string | null> {
  const to10 = normalizeUsDigits10(toRaw || "");
  if (!to10) return null;

  // Tier 2 (Office): direct lookup (no full table scan)
  const office = await prisma.officeSetup.findFirst({
    where: {
      OR: [
        { officePhone: to10 },
        { officePhone: { contains: to10 } }, // tolerate formatting if any older rows exist
      ],
    },
    select: { userId: true },
  });
  if (office?.userId) return String(office.userId);

  // Tier 1/3 (WorkforceProfile): lookup by companyPhone then map userEmail -> User.id
  const prof = await prisma.workforceProfile.findFirst({
    where: {
      OR: [
        { companyPhone: to10 },
        { companyPhone: { contains: to10 } },
      ],
    },
    select: { userEmail: true },
  });

  const email = String(prof?.userEmail || "").trim();
  if (!email) return null;

  const u = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  return u?.id ? String(u.id) : null;
}



export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const fromRaw = (formData.get("From") as string | null) ?? null;
    const toRaw = (formData.get("To") as string | null) ?? null;
    const userId = await resolveUserIdForInboundTo(toRaw);
    if (!userId) {
      console.warn("[SMS-INBOUND] Could not resolve user for inbound To:", toRaw);
    }

    const bodyRaw = ((formData.get("Body") as string | null) ?? "").trim();
    const bodyUpper = bodyRaw.toUpperCase();

    console.log("[SMS-INBOUND]", { from: fromRaw, body: bodyUpper });

    if (!fromRaw) {
      return NextResponse.json(
        { ok: false, error: "Missing phone number in inbound SMS." },
        { status: 400 }
      );
    }

    const phone10 = normalizeUsDigits10(fromRaw);
    if (!phone10) {
      return NextResponse.json(
        { ok: false, error: "Invalid phone number in inbound SMS." },
        { status: 400 }
      );
    }

    // If we can't resolve which user owns the inbound "To" number, do not write to DB.
    // This prevents cross-tenant contamination.
    if (!userId) {
      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>Thanks for your message. Reply STOP to opt out at any time.</Message>
</Response>`;
      return new NextResponse(twiml, {
        status: 200,
        headers: { "Content-Type": "text/xml" },
      });
    }

    const now = new Date();

    // Ensure a user-scoped lead exists for this inbound sender (From phone).
    // IMPORTANT: do NOT use phone-based synthetic emails.
    // Also, Unified Inbox currently hides *@infinityai.local, so use a neutral placeholder domain.
    const existing = await prisma.lead.findFirst({
      where: { userId: String(userId), phone: phone10 },
      select: { id: true },
    });

    if (!existing) {
      const placeholderEmail = `unknown+${randomUUID()}@lead.local`;
      await prisma.lead.create({
        data: {
          userId: String(userId),
          phone: phone10,
          email: placeholderEmail,
          name: "",
          source: "sms-inbound",
          lastContactAt: now,
          lastContactType: "sms-inbound",
          lastSmsInboundAt: now,
          lastSmsInboundBody: bodyRaw.slice(0, 500) || null,
        },
      });
    }

    // Always record inbound activity (used by no-show logic)
    await prisma.lead.updateMany({
      where: { userId: String(userId), phone: phone10 },
      data: {
        lastSmsInboundAt: now,
        lastSmsInboundBody: bodyRaw.slice(0, 500) || null,
        lastContactAt: now,
        lastContactType: "sms-inbound",
      },
    });

    const isStop = STOP_KEYWORDS.includes(bodyUpper);

    if (isStop) {
      await prisma.lead.updateMany({
        where: { userId: String(userId), phone: phone10 },
        data: { smsOptOut: true },
      });

      const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>You have opted out of Infinity AI Workforce SMS. You will no longer receive messages.</Message>
</Response>`;

      return new NextResponse(twiml, {
        status: 200,
        headers: { "Content-Type": "text/xml" },
      });
    }

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>Thanks for your message. Reply STOP to opt out at any time.</Message>
</Response>`;

    return new NextResponse(twiml, {
      status: 200,
      headers: { "Content-Type": "text/xml" },
    });
  } catch (err: any) {
    console.error("[SMS-INBOUND] Error:", err);
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
