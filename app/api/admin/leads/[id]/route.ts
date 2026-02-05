import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const body = await request.json();

  // Allow partial updates; adjust fields as needed for your Lead model
  const lead = await prisma.lead.update({
    where: { id },
    data: {
      name: body.name,
      email: body.email,
      userId: body.userId ?? undefined,
    },
  });

  return NextResponse.json({ ok: true, lead });
}
