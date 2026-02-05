import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = (body.email ?? body.to ?? "").toString().trim().toLowerCase();
    const phone = (body.phone ?? "").toString().trim();

    if (!email && !phone) {
      return NextResponse.json(
        { ok: false, error: "email or phone is required" },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.findFirst({
      where: email
        ? { email }
        : { phone },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        source: true,
      },
    });

    if (!lead) {
      return NextResponse.json(
        { ok: false, error: "Lead not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, lead }, { status: 200 });
  } catch (err: any) {
    console.error("[workforce/leads/lookup] error:", err);
    return NextResponse.json(
      { ok: false, error: "Lookup failed" },
      { status: 500 }
    );
  }
}
