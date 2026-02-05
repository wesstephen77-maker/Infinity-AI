import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// NOTE (launch-safe):
// For now we store Office setup under a single "owner" profile email.
// Later we can switch this to session-based auth without changing the UI.
const OWNER_EMAIL = process.env.OFFICE_OWNER_EMAIL || "wes@mynewinfinityai.com";

export async function GET() {
  try {
    const p = await prisma.workforceProfile.findUnique({
      where: { userEmail: OWNER_EMAIL },
      select: {
        businessName: true,
        companyPhone: true,
        companyEmail: true,
        replyToEmail: true,
        aiVoice: true,
        aiPersonality: true,
        about: true,
      },
    });

    return NextResponse.json({
      ok: true,
      officeName: p?.businessName ?? "",
      officePhone: p?.companyPhone ?? "",
      officeEmail: p?.companyEmail ?? "",
      replyToEmail: p?.replyToEmail ?? "wes@mynewinfinityai.com",
      aiVoice: p?.aiVoice ?? "Female – calm and professional",
      aiPersonality:
        p?.aiPersonality ?? "Professional, calm, and reassuring — like a front desk",
      about: p?.about ?? "",
    });
  } catch (e: any) {
    console.error("[office-setup/GET] error:", e);
    return NextResponse.json(
      { ok: false, error: e?.message || "Failed to load office setup" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const officeName = String(body.officeName ?? "");
    const officePhone = String(body.officePhone ?? "");
    const officeEmail = String(body.officeEmail ?? "");
    const replyToEmail = String(body.replyToEmail ?? "");
    const aiVoice = String(body.aiVoice ?? "");
    const aiPersonality = String(body.aiPersonality ?? "");
    const about = String(body.about ?? "");

    const saved = await prisma.workforceProfile.upsert({
      where: { userEmail: OWNER_EMAIL },
      create: {
        userEmail: OWNER_EMAIL,
        businessName: officeName,
        companyPhone: officePhone,
        companyEmail: officeEmail,
        replyToEmail: replyToEmail || null,
        aiVoice: aiVoice || null,
        aiPersonality: aiPersonality || null,
        about: about || null,
      },
      update: {
        businessName: officeName,
        companyPhone: officePhone,
        companyEmail: officeEmail,
        replyToEmail: replyToEmail || null,
        aiVoice: aiVoice || null,
        aiPersonality: aiPersonality || null,
        about: about || null,
      },
      select: { userEmail: true, updatedAt: true },
    });

    return NextResponse.json({ ok: true, saved });
  } catch (e: any) {
    console.error("[office-setup/POST] error:", e);
    return NextResponse.json(
      { ok: false, error: e?.message || "Failed to save office setup" },
      { status: 500 }
    );
  }
}
