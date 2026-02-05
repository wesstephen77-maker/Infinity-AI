import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DEFAULT_PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? DEFAULT_PAGE_SIZE.toString());
  const query = (searchParams.get("q") ?? "").trim();

  const where: any = {
    // Hide retired/internal-email leads at the query level (display-only; no DB changes)
    NOT: [
      { email: { startsWith: "retired-" } },
      { email: { endsWith: "@infinityai.local" } },
    ],
    // Keep office leads included; only hide truly internal/system sources if they exist.
    source: { notIn: ["system", "internal"] },
  };

  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
      { phone: { contains: query, mode: "insensitive" } },
    ];
  }

  const [total, leads] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const leadsWithOwner = leads.map((lead: any) => ({
    ...lead,
    owner: (lead as any).user ?? null,
  }));


  // Hide retired/internal leads (double-safety) and dedupe by phone/email (display-only)
  const leadsFiltered = (leadsWithOwner || []).filter((l: any) => {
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
    return { hasRealEmail: hasRealEmail ? 1 : 0, created };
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

  return NextResponse.json({
    ok: true,
    page,
    pageSize,
    total,
    leads: leadsOut,
  });
}
