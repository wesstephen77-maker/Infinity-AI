import { prisma } from "@/lib/prisma";

export const ALADD = {
  provider: "google",
  label: "Google Calendar",

  async isConnected(userId: string): Promise<boolean> {
    try {
      // Best-effort: support whichever connection model exists in your recovered schema.
      // @ts-ignore
      if (prisma.calendarConnection) {
        // @ts-ignore
        const row = await prisma.calendarConnection.findFirst({ where: { userId } });
        return Boolean(row);
      }
      // @ts-ignore
      if (prisma.calendarIntegration) {
        // @ts-ignore
        const row = await prisma.calendarIntegration.findFirst({ where: { userId } });
        return Boolean(row);
      }
      return false;
    } catch {
      return false;
    }
  },
};
