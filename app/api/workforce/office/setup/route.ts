import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET: load setup for current user (fallback empty)
export async function GET() {
  try {
    // TODO: swap to your auth user id (NextAuth) when ready
    const userId = "demo";

    const setup = await prisma.officeSetup.findUnique({ where: { userId } });
    return NextResponse.json({ ok: true, setup: setup ?? null });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Failed" }, { status: 500 });
  }
}

// POST: save setup
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userId = "demo";

    const setup = await prisma.officeSetup.upsert({
      where: { userId },
      create: { userId, ...body },
      update: { ...body },
    });

    return NextResponse.json({ ok: true, setup });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Failed" }, { status: 500 });
  }
}
