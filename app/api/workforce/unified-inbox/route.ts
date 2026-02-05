import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session as any)?.user?.id;

    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    // Unified Inbox currently reads "lead items" (not actual email/SMS threads yet).
    // To make the inbox testable, include:
    // - leads belonging to this user (user-scoped)
    const leads = await prisma.lead.findMany({
      where: {
      NOT: { email: { startsWith: "retired-" } },
        OR: [
          { userId },
        ],
      },
      orderBy: [
        { lastContactAt: "desc" },
        { createdAt: "desc" },
      ],
      take: 75,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        source: true,
        leadStatus: true,
        leadScore: true,
        lastContactAt: true,
        lastContactType: true,
        createdAt: true,
      },
    });

    
    // Hide retired/internal leads and dedupe by phone (display-only; no DB changes)
    const leadsFiltered = (leads || []).filter((l: any) => {
      const e = String(l?.email || "").trim().toLowerCase();
      if (!e) return true; // allow phone-only leads
      if (e.startsWith("retired-")) return false;
      if (e.endsWith("@infinityai.local")) return false;
      return true;
    });

    const scoreLead = (l: any) => {
      const e = String(l?.email || "").trim().toLowerCase();
      const hasRealEmail = !!e && !e.startsWith("retired-") && !e.endsWith("@infinityai.local");
      const created = l?.createdAt ? new Date(l.createdAt).getTime() : 0;
      return {
        hasRealEmail: hasRealEmail ? 1 : 0,
        created,
      };
    };

    const pickBetter = (a: any, b: any) => {
      const sa = scoreLead(a);
      const sb = scoreLead(b);
      if (sa.hasRealEmail !== sb.hasRealEmail) return sb.hasRealEmail > sa.hasRealEmail ? b : a;
      if (sa.created !== sb.created) return sb.created > sa.created ? b : a;
      return a;
    };

    const byKey = new Map<string, any>();
    for (const l of leadsFiltered) {
      const phone = String(l?.phone || "").trim();
      const email = String(l?.email || "").trim().toLowerCase();
      const key = phone ? `p:${phone}` : (email ? `e:${email}` : `id:${String(l?.id || "")}`);
      const existing = byKey.get(key);
      byKey.set(key, existing ? pickBetter(existing, l) : l);
    }

    const leadsOut = Array.from(byKey.values());
    return NextResponse.json({ ok: true, leads: leadsOut });

  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed" },
      { status: 500 }
    );
  }
}
