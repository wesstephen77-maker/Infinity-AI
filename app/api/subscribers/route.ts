import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = body?.email as string | undefined;
    const source = body?.source as string | null | undefined;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const sub = await prisma.subscriber.upsert({
      where: { email },
      create: {
        id: randomUUID(),
        email,
        source: source ?? null,
      },
      update: {
        source: source ?? null,
      },
    });

    return NextResponse.json(sub, { status: 201 });
  } catch (err: any) {
    console.error("Error in /api/subscribers:", err);
    return NextResponse.json(
      { error: "Failed to create/update subscriber" },
      { status: 500 }
    );
  }
}
