import type { ComposeContext, Channel } from "./types";

function pickChannelMaybe(a: unknown, b: unknown): { channel: Channel; ctx: ComposeContext } {
  // Called as buildInjectedContext(channel, ctx)
  if (typeof a === "string") {
    return { channel: a as Channel, ctx: (b as ComposeContext) || {} };
  }
  // Called as buildInjectedContext(ctx)
  const ctx = (a as ComposeContext) || {};
  const channel = (ctx.channel as Channel) || "email";
  return { channel, ctx };
}

/**
 * Backward compatible:
 *   buildInjectedContext(channel, ctx)
 *   buildInjectedContext(ctx)
 */
export function buildInjectedContext(channel: Channel, ctx: ComposeContext): string;
export function buildInjectedContext(ctx: ComposeContext): string;
export function buildInjectedContext(a: unknown, b?: unknown): string {
  const { channel, ctx } = pickChannelMaybe(a, b);

  const parts: string[] = [];
  parts.push(`CHANNEL: ${channel}`);

  const businessName = ctx.businessName;
  const about = ctx.about ?? ctx.businessAbout;

  const leadName = ctx.leadName ?? ctx.name;
  const leadEmail = ctx.leadEmail ?? ctx.email;
  const leadPhone = ctx.leadPhone ?? ctx.phone;

  if (businessName) parts.push(`BUSINESS: ${businessName}`);
  if (about) parts.push(`ABOUT: ${about}`);
  if (leadName) parts.push(`LEAD_NAME: ${leadName}`);
  if (leadEmail) parts.push(`LEAD_EMAIL: ${leadEmail}`);
  if (leadPhone) parts.push(`LEAD_PHONE: ${leadPhone}`);
  if (ctx.intent) parts.push(`INTENT: ${ctx.intent}`);
  if (ctx.notes) parts.push(`NOTES: ${ctx.notes}`);

  return parts.join("\n");
}
