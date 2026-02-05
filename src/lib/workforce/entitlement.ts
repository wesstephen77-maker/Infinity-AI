export type EntitlementStatus = "active" | "inactive";

export type Entitlement = {
  // legacy booleans
  tier1: boolean;
  tier2: boolean;
  tier3: boolean;

  // compat fields used by some pages (e.g. office gating)
  // tier: 1 Assistant, 2 Office, 3 Business
  tier: number;
  status: EntitlementStatus;
};

export async function getEntitlementForSession(): Promise<Entitlement> {
  // Safe default to keep dev stable.
  // Replace with real tier gating later.
  return {
    tier1: true,
    tier2: true,
    tier3: true,
    tier: 3,
    status: "active",
  };
}
