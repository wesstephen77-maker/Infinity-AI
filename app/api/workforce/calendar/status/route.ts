import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { ALADD } from "@/lib/workforce/aladdCalendar";

export async function GET() {
  const session = await getServerSession(authOptions);

  const email = (session as any)?.user?.email as string | undefined;
  let userId = (session as any)?.user?.id as string | undefined;

  if (!userId && email) {
    const u = await prisma.user.findUnique({ where: { email } });
    userId = u?.id;
  }

  if (!userId) return NextResponse.json({ connected: false }, { status: 200 });

  const connected = await ALADD.isConnected(userId);
  return NextResponse.json({ connected }, { status: 200 });
}
