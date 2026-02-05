import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeUsDigits10 } from "@/lib/workforce/phone";
import { randomUUID } from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function findBestLeadByPhone(phoneNorm: string) {
  if (!phoneNorm) return null;

  const phone = String(phoneNorm || "").trim();
  const orPhone = [
    { phone: phone },
    { phone: { contains: phone } },
    { phone: { endsWith: phone } },
  ] as any;

  // Prefer a lead that already has a REAL email (not @infinityai.local)
  const real = await prisma.lead.findFirst({
    where: {
      OR: orPhone,
      NOT: { email: { endsWith: "@infinityai.local" } },
    },
    orderBy: { createdAt: "desc" },
  });
  if (real) return real;

  // Otherwise, reuse an existing synthetic lead for this phone if it exists
  const synth = await prisma.lead.findFirst({
    where: {
      OR: orPhone,
      email: { endsWith: "@infinityai.local" },
    },
    orderBy: { createdAt: "desc" },
  });

  return synth ?? null;
}

function isValidEmail(email: string) {
  const e = (email || "").trim().toLowerCase();
  return !!e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
}

export async function POST(req: Request) {
  
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
try {
    const body = await req.json().catch(() => ({}));

    // Accept BOTH Office + Tier3 field names
    const nameRaw = body.name ?? body.patientName ?? "";
    const phoneRaw = body.phone ?? body.patientPhone ?? "";
    const emailRaw = body.email ?? body.patientEmail ?? "";

    const name = typeof nameRaw === "string" ? nameRaw.trim() : "";
    const phoneInput = typeof phoneRaw === "string" ? phoneRaw.trim() : (phoneRaw ? String(phoneRaw).trim() : "");
    const phoneNorm = phoneInput ? normalizeUsDigits10(phoneInput) : null;

    const emailCandidate =
      typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : (emailRaw ? String(emailRaw).trim().toLowerCase() : "");

    const now = new Date();

    // If we have a valid email, use it (canonical)
    if (emailCandidate && isValidEmail(emailCandidate)) {
      const lead = await prisma.lead.upsert({
        where: { userId_email: { userId, email: emailCandidate } },
        update: {
          name: name || undefined,
          phone: phoneNorm || undefined,
          source: "office",
          leadStatus: "cold",
          leadScore: 10,
          lastContactType: "office",
          lastContactAt: now,
        },
        create: {
          name: name || "Unknown",
          email: emailCandidate,
          phone: phoneNorm,
          source: "office",
          leadStatus: "cold",
          leadScore: 10,
          lastContactType: "office",
          lastContactAt: now,
        },
      });

      return NextResponse.json({ ok: true, lead, leadId: lead.id });
    }

    // No email provided → phone-first (NO phone-based synthetic emails)
    if (phoneNorm) {
      const existing = await findBestLeadByPhone(phoneNorm);

      if (existing) {
        const lead = await prisma.lead.update({
          where: { id: existing.id },
          data: {
            name: name || existing.name || undefined,
            phone: phoneNorm,
            source: "office",
            leadStatus: "cold",
            leadScore: 10,
            lastContactType: "office",
            lastContactAt: now,
          },
        });
        return NextResponse.json({ ok: true, lead, leadId: lead.id });
      }
    }

    // Still nothing resolvable → create a non-phone synthetic placeholder
    const syntheticEmail = `unknown-${randomUUID()}@infinityai.local`;

    const lead = await prisma.lead.create({
      data: {
        name: name || "Unknown",
        email: syntheticEmail,
        phone: phoneNorm,
        source: "office",
        leadStatus: "cold",
        leadScore: 10,
        lastContactType: "office",
        lastContactAt: now,
      },
    });

    return NextResponse.json({ ok: true, lead, leadId: lead.id });
  } catch (err) {
    console.error("Office lead-only upsert failed:", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
