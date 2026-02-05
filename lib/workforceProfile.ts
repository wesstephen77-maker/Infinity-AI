import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/**
 * getActiveWorkforceProfile (MULTI-TENANT SAFE)
 *
 * IMPORTANT (schema truth):
 * - WorkforceProfile is scoped by userEmail (there is NO userId column on WorkforceProfile).
 *
 * Rules:
 * - Never return a global/latest profile.
 * - Always scope to the current session userEmail.
 * - Optional override param supports passing an email explicitly.
 */
export async function getActiveWorkforceProfile(userEmailOverride?: string | null) {
  const session = await getServerSession(authOptions);

  const sessionEmail =
    typeof (session as any)?.user?.email === "string"
      ? String((session as any).user.email).trim()
      : "";

  const arg =
    typeof userEmailOverride === "string" && userEmailOverride.trim()
      ? userEmailOverride.trim()
      : "";

  // Accept only emails as overrides; otherwise ignore.
  const userEmail = (arg.includes("@") ? arg : sessionEmail).trim();

  if (!userEmail) return null;

  // Deterministic + tenant-safe: always filtered by userEmail.
  const profile = await prisma.workforceProfile.findFirst({
    where: { userEmail },
    orderBy: { updatedAt: "desc" },
  });

  if (!profile) return null;

  // Normalize output for callers: many UIs read `profile.phone`, but DB stores it as `companyPhone`.
  // Prefer companyPhone, then fall back to phone if present.
  return {
    ...(profile as any),
    phone: (profile as any).companyPhone ?? (profile as any).phone ?? null,
  } as any;
}
