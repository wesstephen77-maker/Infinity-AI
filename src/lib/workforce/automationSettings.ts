import { prisma } from "@/lib/prisma";

/**
 * Always returns a real AutomationSettings row (created if missing).
 * Relies on schema defaults for most fields.
 */
export async function getOrCreateAutomationSettings(userId: string) {
  // Prefer findUnique by userId if your schema has @@unique([userId])
  // If it's findFirst-compatible only, Prisma will still accept findFirst.
  const existing = await prisma.automationSettings.findFirst({ where: { userId } });
  if (existing) return existing;

  // Create with safe minimal required fields; schema defaults fill the rest.
  return await prisma.automationSettings.create({
    data: {
      userId,
      enabled: false,
      // DO NOT set runLive here unless it exists in your Prisma model.
      // (Your earlier TSC error suggests it does NOT exist on AutomationSettings.)
    },
  });
}
