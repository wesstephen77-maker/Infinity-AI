import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const id: string | undefined = body.id;

    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Lead ID is required" },
        { status: 400 }
      );
    }

    // Clean up related records first
    await prisma.leadEmail.deleteMany({
      where: { leadId: id },
    });

    await prisma.emailDraft.deleteMany({
      where: { leadId: id },
    });

    // If you have call logs tied to this lead, you can also do:
    // await prisma.callLog.deleteMany({ where: { leadId: id } });

    await prisma.lead.delete({
      where: { id },
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("[workforce/leads/delete] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
