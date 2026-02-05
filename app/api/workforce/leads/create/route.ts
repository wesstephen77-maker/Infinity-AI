import { NextRequest, NextResponse } from "next/server";
import { normalizeUsDigits10 } from "@/lib/workforce/phone";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

function isValidEmail(email: string) {
  const e = (email || "").trim().toLowerCase();
  return !!e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
}

function isSyntheticEmail(email: string) {
  const e = (email || "").trim().toLowerCase();
  return e.endsWith("@infinityai.local") || e.startsWith("unknown-") || e.startsWith("office-");
}

function toSyntheticEmail() {
  return `unknown-${randomUUID()}@infinityai.local`;
}

async function findBestLeadByPhone(phoneNorm: string) {
  if (!phoneNorm) return null;

  const phone = String(phoneNorm || "").trim();
  const orPhone = [
    { phone: phone },
    { phone: { contains: phone } },
    { phone: { endsWith: phone } },
  ] as any;

  // Prefer a lead that already has a REAL email
  const real = await prisma.lead.findFirst({
    where: {
      OR: orPhone,
      NOT: { email: { endsWith: "@infinityai.local" } },
    },
    orderBy: { createdAt: "desc" },
  });
  if (real) return real;

  // Otherwise use an existing synthetic lead for this phone
  const synth = await prisma.lead.findFirst({
    where: { OR: orPhone, email: { endsWith: "@infinityai.local" } },
    orderBy: { createdAt: "desc" },
  });
  return synth ?? null;
}

export async function POST(req: NextRequest) {
  
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
try {
    const body = await req.json().catch(() => ({}));

    const name = (body?.name || "").toString().trim() || null;
    const phoneRaw = (body?.phone || "").toString().trim() || null;
    const phoneNorm = normalizeUsDigits10(phoneRaw) || null;

    const emailRaw = (body?.email ?? null) as any;
    const emailCandidate = (emailRaw || "").toString().trim().toLowerCase();
    const hasRealEmail = isValidEmail(emailCandidate);

    const source = (body?.source || "").toString().trim() || "manual";
    const notes = (body?.notes || "").toString().trim() || null;

    const now = new Date();

    // Require at least phone or real email
    if (!phoneNorm && !hasRealEmail) {
      return NextResponse.json(
        { ok: false, error: "Provide at least a valid email or a phone number." },
        { status: 400 }
      );
    }

    // ✅ If we don't have a real email, bind/update by PHONE
    if (!hasRealEmail && phoneNorm) {
      const existing = await findBestLeadByPhone(phoneNorm);

      if (existing) {
        const keepEmail = existing.email;

        const updated = await prisma.lead.update({
          where: { id: existing.id },
          data: {
            name: name ?? existing.name,
            phone: phoneNorm,
            source: existing.source || source,
            message: notes ?? existing.message,
            leadStatus: existing.leadStatus || "cold",
            leadScore: existing.leadScore ?? 10,
            lastContactType: existing.lastContactType || "manual",
            lastContactAt: now,
            // IMPORTANT: DO NOT set email here
          } as any,
        });

        return NextResponse.json({ ok: true, lead: { ...updated, email: keepEmail }, leadId: updated.id });
      }

      const created = await prisma.lead.create({
        data: {
          name,
          email: toSyntheticEmail(),
          phone: phoneNorm,
          source,
          message: notes,
          leadStatus: "cold",
          leadScore: 10,
          lastContactType: "manual",
          lastContactAt: now,
        } as any,
      });

      return NextResponse.json({ ok: true, lead: created, leadId: created.id });
    }

    // ✅ We DO have a real email -> PHONE-FIRST merge to prevent duplicates
    if (phoneNorm) {
      const existingByPhone = await findBestLeadByPhone(phoneNorm);

      if (existingByPhone && isSyntheticEmail(existingByPhone.email || "")) {
        try {
          const upgraded = await prisma.lead.update({
            where: { id: existingByPhone.id },
            data: {
              name: name ?? existingByPhone.name,
              phone: phoneNorm,
              email: emailCandidate,
              source: existingByPhone.source || source,
              message: notes ?? existingByPhone.message,
              leadStatus: existingByPhone.leadStatus || "cold",
              leadScore: existingByPhone.leadScore ?? 10,
              lastContactType: "manual",
              lastContactAt: now,
            } as any,
          });

          return NextResponse.json({ ok: true, lead: upgraded, leadId: upgraded.id });
        } catch (e: any) {
          const existingByEmail = await prisma.lead.findFirst({ where: { email: emailCandidate, userId } });
          if (existingByEmail) {
            const updatedEmailLead = await prisma.lead.update({
              where: { id: existingByEmail.id },
              data: {
                name: name ?? existingByEmail.name,
                phone: phoneNorm,
                source: existingByEmail.source || source,
                message: notes ?? existingByEmail.message,
                leadStatus: existingByEmail.leadStatus || "cold",
                leadScore: existingByEmail.leadScore ?? 10,
                lastContactType: existingByEmail.lastContactType || "manual",
                lastContactAt: now,
              } as any,
            });
            return NextResponse.json({ ok: true, lead: updatedEmailLead, leadId: updatedEmailLead.id });
          }
          throw e;
        }
      }
    }

    // Otherwise, upsert by real email
    const lead = await prisma.lead.upsert({
      where: { userId_email: { userId, email: emailCandidate } },
      update: {
        name,
        phone: phoneNorm,
        source,
        message: notes,
        leadStatus: "cold",
        leadScore: 10,
        lastContactType: "manual",
        lastContactAt: now,
      } as any,
      create: {
        name,
        email: emailCandidate,
        phone: phoneNorm,
        source,
        message: notes,
        leadStatus: "cold",
        leadScore: 10,
        lastContactType: "manual",
        lastContactAt: now,
      } as any,
    });

    return NextResponse.json({ ok: true, lead, leadId: lead.id });
  } catch (err) {
    console.error("[workforce/leads/create] failed:", err);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
