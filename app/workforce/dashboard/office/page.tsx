import OfficeDashboardClient from "../../../../src/components/workforce/OfficeDashboardClient";
import DisabledTier from "@/lib/workforce/DisabledTier";
import { getEntitlementForSession } from "@/lib/workforce/entitlement";

export default async function OfficeDashboardPage() {
  const ent = await getEntitlementForSession();

  // Tier 2 includes Tier 1
  if (!ent || ent.tier < 2 || ent.status !== "active") {
    return <DisabledTier title="AI Office (Tier 2) requires an active Tier 2 subscription." />;
  }

  return <OfficeDashboardClient />;
}
