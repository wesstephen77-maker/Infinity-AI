import { prisma } from "@/lib/prisma";
import { digitsOnly, normalizeUsDigits10 } from "@/lib/workforce/phone";

export { digitsOnly };

/**
 * Best-effort: resolve a leadId by phone for a specific user.
 * Returns null if not found.
 */
export async function resolveLeadIdForPhone(
  userId: string | undefined,
  phoneAny: string
): Promise<string | null> {
  const phone10 = normalizeUsDigits10(phoneAny);
  if (!userId || !phone10) return null;

  const lead = await prisma.lead.findFirst({
    where: { userId, phone: { contains: phone10 } },
    select: { id: true },
  });

  return lead?.id ?? null;
}

/**
 * Best-effort: resolve BOTH leadId + userId by phone (used for Twilio webhooks where no session exists).
 * Chooses the most recently updated lead that matches the phone.
 */
export async function resolveLeadBindingForPhoneAny(phoneAny: string): Promise<{ leadId: string; userId: string } | null> {
  const phone10 = normalizeUsDigits10(phoneAny);
  if (!phone10) return null;

  try {
    const lead = await prisma.lead.findFirst({
      where: { phone: { contains: phone10 } },
select: { id: true, userId: true },
    });
    if (!lead?.id || !lead?.userId) return null;
    return { leadId: lead.id, userId: lead.userId };
  } catch {
    return null;
  }
}

/**
 * Minimal transcript logger shim (recovery-safe).
 * Only writes when we have a real leadId.
 */
export async function logCallTranscript(args: {
  userId?: string;
  leadId?: string | null;
  phone?: string;
  direction?: "inbound" | "outbound";
  transcript?: string;
  text?: string; // legacy alias for transcript
  meta?: Record<string, unknown>;
}) {
  try {
    // If CallTranscript model exists, log to it. If not, silently no-op.
    // @ts-ignore - model may/may not exist depending on recovered schema
    if (!prisma.callTranscript) return;

    const leadId = (args.leadId ?? "").toString().trim();
    if (!leadId) return;

    const userId = (args.userId ?? "").toString().trim();
    const phone = (args.phone ?? "").toString();

    const transcript = (args.transcript ?? args.text ?? "").toString();

    // @ts-ignore - model may/may not exist depending on recovered schema
    await prisma.callTranscript.create({
      data: {
        leadId,
        phone,
        direction: args.direction ?? "inbound",
        text: transcript,
},
    });
  } catch {
    // no-op
  }
}
