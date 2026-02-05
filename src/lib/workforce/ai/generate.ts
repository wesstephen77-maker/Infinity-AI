import type { ComposeContext, Channel } from "./types";
import { buildInjectedContext } from "./prompt";

/**
 * Safe deterministic shim.
 * Backward compatible with older call sites:
 * - accepts prompt/userPrompt/goal/temperature
 * - returns both text and body
 */
export async function generateAiMessage(args: {
  channel: Channel;
  ctx: ComposeContext;
  userPrompt?: string;
  prompt?: string; // legacy
  goal?: string;   // legacy
  temperature?: number; // legacy/no-op in shim
}) {
  const injected = buildInjectedContext(args.channel, args.ctx as any);

  const base =
    args.userPrompt?.trim() ||
    args.prompt?.trim() ||
    args.goal?.trim() ||
    (args.channel === "email"
      ? "Write a short professional email based on the context."
      : args.channel === "sms"
      ? "Write a short SMS based on the context."
      : "Write a short callout script based on the context.");

  const text =
    `${base}\n\n` +
    `---\n` +
    `Context:\n${injected}\n`;

  return {
    ok: true as const,
    subject: args.channel === "email" ? "Quick update" : undefined,
    text,
    body: text, // legacy alias expected by some routes
    raw: { injected }, // some routes read `.raw`
  };
}
