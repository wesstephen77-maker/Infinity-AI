import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

function cleanPhone(raw: string) {
  const d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  // basic US normalization: keep last 10 if 11 starts with 1
  if (d.length === 11 && d.startsWith("1")) return d.slice(1);
  return d;
}

export async function POST(req: NextRequest) {
  
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
try {
    const body = await req.json().catch(() => ({}));
    const email = (body.email ?? body.to ?? "").toString().trim().toLowerCase();
    const phoneRaw = (body.phone ?? "").toString().trim();
    const phone = cleanPhone(phoneRaw);

    if (!email) {
      return NextResponse.json({ ok: false, error: "email is required" }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ ok: false, error: "phone is required" }, { status: 400 });
    }

    const lead = await prisma.lead.update({
      where: { userId_email: { userId, email } },
      data: { phone },
      select: { id: true, email: true, phone: true, name: true },
    });

    return NextResponse.json({ ok: true, lead }, { status: 200 });
  } catch (err: any) {
    console.error("[workforce/leads/set-phone] error:", err);
    return NextResponse.json({ ok: false, error: "Failed to set phone" }, { status: 500 });
  }
}
