import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const draftId: string | undefined = body.id;

    if (!draftId) {
      return NextResponse.json(
        { ok: false, error: "Draft ID is required" },
        { status: 400 }
      );
    }

    await prisma.emailDraft.update({
      where: { id: draftId },
      data: {
        status: "archived",
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[email-drafts/archive] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal error" },
      { status: 500 }
    );
  }
}
