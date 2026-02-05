import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_request: NextRequest) {
  // Use only fields we know exist on your schema
  const [leadCount, subscriberCount, userCount] = await Promise.all([
    prisma.lead.count(),
    prisma.subscriber.count(),
    prisma.user.count(),
  ]);

  // For now, status-based metrics are placeholders (0)
  const qualifiedCount = 0;
  const wonCount = 0;
  const lostCount = 0;

  return NextResponse.json({
    ok: true,
    totals: {
      leads: leadCount,
      qualified: qualifiedCount,
      won: wonCount,
      lost: lostCount,
      subscribers: subscriberCount,
      users: userCount,
    },
  });
}
