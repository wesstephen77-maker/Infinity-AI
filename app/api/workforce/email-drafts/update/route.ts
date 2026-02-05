import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));

    const id = String(body?.id || "").trim();
    const subject = String(body?.subject || "").trim();
    const draftBody = String(body?.body || "").trim();

    if (!id) return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
    if (!subject) return NextResponse.json({ ok: false, error: "Subject is required" }, { status: 400 });
    if (!draftBody) return NextResponse.json({ ok: false, error: "Draft body is required" }, { status: 400 });

    const updated = await prisma.emailDraft.update({
      where: { id },
      data: { subject, body: draftBody },
      include: { lead: true },
    });

    return NextResponse.json({ ok: true, draft: updated }, { status: 200 });
  } catch (error: any) {
    console.error("[POST /api/workforce/email-drafts/update] Error:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to update draft",
        dev: process.env.NODE_ENV !== "production" ? String(error?.message || error) : undefined,
      },
      { status: 500 }
    );
  }
}
