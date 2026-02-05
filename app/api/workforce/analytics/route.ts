import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const daysParam = url.searchParams.get("days");
    const days = daysParam ? parseInt(daysParam, 10) : 30;

    const since = new Date();
    since.setDate(since.getDate() - days);

    const leads = await prisma.lead.findMany({
      where: {
      NOT: { email: { startsWith: "retired-" } },
        createdAt: {
          gte: since,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    
    

    // Hide retired/internal leads and dedupe by phone/email (display-only; no DB changes)
    const leadsFiltered = (Array.isArray(leads) ? leads : []).filter((l: any) => {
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

    const leadsForAnalytics = Array.from(byKey.values());

    const visibleLeads = leadsForAnalytics;
    const totalLeads = leadsForAnalytics.length;
    const statusCounts = {
      cold: 0,
      warm: 0,
      hot: 0,
      readyToBuy: 0,
    };

    const sourceCounts: Record<string, number> = {};

    let totalScore = 0;
    let scoredLeads = 0;

    const hotLeads: any[] = [];
    const warmLeads: any[] = [];
    const coldLeads: any[] = [];
    const readyLeads: any[] = [];

    for (const lead of leadsForAnalytics) {
      const status = (lead.leadStatus ?? "cold") as keyof typeof statusCounts;
      if (statusCounts[status] !== undefined) {
        statusCounts[status]++;
      }

      if (lead.leadScore && lead.leadScore > 0) {
        totalScore += lead.leadScore;
        scoredLeads++;
      }

      const src = lead.source ?? "unknown";
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;

      switch (lead.leadStatus) {
        case "hot":
          hotLeads.push(lead);
          break;
        case "warm":
          warmLeads.push(lead);
          break;
        case "readyToBuy":
          readyLeads.push(lead);
          break;
        default:
          coldLeads.push(lead);
          break;
      }
    }

    const avgScore = scoredLeads > 0 ? totalScore / scoredLeads : 0;

    const byScoreDesc = (a: any, b: any) =>
      (b.leadScore ?? 0) - (a.leadScore ?? 0);

    hotLeads.sort(byScoreDesc);
    warmLeads.sort(byScoreDesc);
    coldLeads.sort(byScoreDesc);
    readyLeads.sort(byScoreDesc);

    return NextResponse.json({
      totalLeads,
      statusCounts,
      sourceCounts,
      avgScore,
      leads: visibleLeads,
      visibleLeads,
      hotLeads: hotLeads.slice(0, 50),
      warmLeads: warmLeads.slice(0, 50),
      coldLeads: coldLeads.slice(0, 50),
      readyLeads: readyLeads.slice(0, 50),
    });
  } catch (error: any) {
    console.error("[workforce/analytics] Error:", error);
    return NextResponse.json(
      { error: "Failed to load analytics" },
      { status: 500 }
    );
  }
}
