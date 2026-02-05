export type Channel = "email" | "sms" | "callout";

/**
 * ComposeContext supports BOTH new + legacy fields (recovery mode).
 * Many routes pass nulls; allow null to avoid editing dozens of call sites.
 */
export type ComposeContext = {
  threadId?: string | null;
  offsetMinutes?: number | null;
  userId?: string | null;

  // Business profile
  businessName?: string | null;
  about?: string | null;
  businessAbout?: string | null; // legacy alias
  signature?: string | null;
  businessIndustry?: string | null;

  // Lead (new + legacy aliases)
  leadName?: string | null;
  leadEmail?: string | null;
  leadPhone?: string | null;

  name?: string | null;  // legacy alias
  email?: string | null; // legacy alias
  phone?: string | null; // legacy alias

  // Some callers embed these
  channel?: Channel | null;
  box?: string | null; // legacy "box" routing

  leadId?: string | null;
  appointmentTitle?: string | null;

  intent?: string | null;
  tone?: "friendly" | "professional" | "direct" | null;
  notes?: string | null;

  // Legacy misc
  goal?: string | null;
  prompt?: string | null;

  // Extra recovery fields used by dev/test + sms flows
  lastInboundText?: string | null;
  appointmentStartISO?: string | null;
  leadStage?: string | null;

};

