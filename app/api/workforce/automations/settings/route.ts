import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function normalizeOffsets(v: unknown) {
  const arr = Array.isArray(v) ? v : [];
  const nums = arr
    .map((x) => Math.floor(Number(x)))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 7 * 24 * 60);
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id as string | undefined;
  if (!userId) return jsonError("Unauthorized", 401);

  const row = await prisma.automationSettings.findUnique({ where: { userId } });

  // Return defaults if missing (without forcing a DB write)
  if (!row) {
    return NextResponse.json({
      ok: true,
      settings: {
        enabled: false,
        appointmentSmsEnabled: false,
        appointmentCallEnabled: false,
        appointmentEmailEnabled: false,
        appointmentOffsetsMinutes: [60],
        businessStartHour: 8,
        businessEndHour: 18,
        timezone: "America/Phoenix",
        noShowEnabled: false,
        noShowAfterMinutes: 15,
        noShowSmsFirst: true,
        noShowCallIfNoResponse: true,
        noShowMaxAttempts: 2,
      },
    });
  }

  return NextResponse.json({ ok: true, settings: row });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id as string | undefined;
  if (!userId) return jsonError("Unauthorized", 401);

  const body = await req.json().catch(() => ({}));

  const data = {
    enabled: !!body.enabled,

    appointmentSmsEnabled: !!body.appointmentSmsEnabled,
    appointmentCallEnabled: !!body.appointmentCallEnabled,
    appointmentEmailEnabled: !!body.appointmentEmailEnabled,
    appointmentOffsetsMinutes: normalizeOffsets(body.appointmentOffsetsMinutes),

    businessStartHour: Math.max(0, Math.min(23, Math.floor(Number(body.businessStartHour ?? 8)))),
    businessEndHour: Math.max(0, Math.min(24, Math.floor(Number(body.businessEndHour ?? 18)))),
    timezone: String(body.timezone || "America/Phoenix"),

    noShowEnabled: !!body.noShowEnabled,
    noShowAfterMinutes: Math.max(1, Math.min(24 * 60, Math.floor(Number(body.noShowAfterMinutes ?? 15)))),
    noShowSmsFirst: !!body.noShowSmsFirst,
    noShowCallIfNoResponse: !!body.noShowCallIfNoResponse,
    noShowMaxAttempts: Math.max(1, Math.min(10, Math.floor(Number(body.noShowMaxAttempts ?? 2)))),
  };

  const saved = await prisma.automationSettings.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });

  return NextResponse.json({ ok: true, settings: saved });
}
