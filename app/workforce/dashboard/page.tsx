import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { prisma } from "@/lib/prisma";
import WorkforceDashboardClient from "./WorkforceDashboardClient";
import { flags } from "@/lib/workforce/flags";
import DisabledTier from "@/lib/workforce/DisabledTier";
import { getEntitlementForSession } from "@/lib/workforce/entitlement";

export const dynamic = "force-dynamic";

export default async function WorkforceDashboardPage() {
  if (!flags.tier1) return <DisabledTier title="Assistant Dashboard (Tier 1) is currently disabled" />;

  const [profile, ent, leads] = await Promise.all([
    getActiveWorkforceProfile(),
    getEntitlementForSession(),
    prisma.lead.findMany({
      where: {
        OR: [
          { source: "workforce-voice" },
          { source: "workforce-business-agent" },
          { source: "office" }, // ✅ include Office lead-only intake
                  { source: "manual" }, // ✅ include Tier 1 manual adds
],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        source: true,
        createdAt: true,
        message: true,
      },
    }),
  ]);

  const tier =
    typeof (ent as any)?.tier === "number"
      ? (ent as any).tier
      : Number((ent as any)?.tier || 0);

  const navTarget: "office" | "business" | null =
    tier >= 3 ? "business" : tier >= 2 ? "office" : null;

  return <WorkforceDashboardClient profile={profile} leads={leads} navTarget={navTarget} />;
}