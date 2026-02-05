/**
 * Feature flags (recovery-safe defaults).
 * Keep everything enabled during recovery to avoid 500s due to gating.
 */
export const flags = {
  tier1: true,
  tier2: true,
  tier3: true,

  sms: true,
  followups: true,
  bulkEmail: true,

  automations: true,
};
