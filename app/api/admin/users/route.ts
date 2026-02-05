import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_request: NextRequest) {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      // no `role` here in Prisma schema, so we omit it
    },
  });

  // If the frontend expects `role`, provide a default value
  const usersWithRole = users.map((user) => ({
    ...user,
    role: "USER",
  }));

  return NextResponse.json({ ok: true, users: usersWithRole });
}
