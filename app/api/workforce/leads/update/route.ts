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

    const data: any = {};

    if (typeof body.name !== "undefined") {
      data.name = body.name || null;
    }
    if (typeof body.email !== "undefined") {
      data.email = body.email || null;
    }
    if (typeof body.phone !== "undefined") {
      data.phone = body.phone || null;
    }
    if (typeof body.source !== "undefined") {
      data.source = body.source || null;
    }
    if (typeof body.leadStatus !== "undefined") {
      data.leadStatus = body.leadStatus || null;
    }
    if (typeof body.leadScore !== "undefined") {
      const scoreNum = Number(body.leadScore);
      data.leadScore = Number.isNaN(scoreNum)
        ? 0
        : Math.max(0, Math.min(100, scoreNum));
    }

    // Optional extras if you ever pass them from the Edit modal
    if (typeof body.lastContactAt !== "undefined") {
      data.lastContactAt = body.lastContactAt
        ? new Date(body.lastContactAt)
        : null;
    }
    if (typeof body.lastContactType !== "undefined") {
      data.lastContactType = body.lastContactType || null;
    }
    if (typeof body.message !== "undefined") {
      data.message = body.message || null;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { ok: false, error: "No updatable fields provided" },
        { status: 400 }
      );
    }

    const updated = await prisma.lead.update({
      where: { id },
      data,
    });

    return NextResponse.json({ ok: true, lead: updated });
  } catch (err: any) {
    console.error("[workforce/leads/update] error:", err);

    // Prisma unique constraint error on email (P2002)
    if (err && err.code === "P2002") {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Another lead already uses that email address. Emails must be unique per lead.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: "Internal server error in /api/workforce/leads/update",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: "/api/workforce/leads/update route is reachable",
  });
}
