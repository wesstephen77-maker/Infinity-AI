import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";

function placeholderEmail(){ return `unknown-${randomUUID()}@infinityai.local`; }

function digitsOnly(v?: string | null) {
  return String(v || "").replace(/\D/g, "");
}

function normalizePhone10(v?: string | null) {
  const d = digitsOnly(v);
  if (!d) return "";
  if (d.length === 11 && d.startsWith("1")) return d.slice(1);
  if (d.length > 10) return d.slice(-10);
  return d;
}

function isValidEmail(email?: string | null) {
  const e = String(email || "").trim().toLowerCase();
  return !!e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
}

function isSyntheticEmail(email?: string | null) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return true;
  // We treat all @infinityai.local and obvious placeholders as synthetic.
  if (e.endsWith("@infinityai.local")) return true;
  if (e.endsWith("@invalid.local")) return true;
  if (e.startsWith("no-email-")) return true;
  if (e.startsWith("office-")) return true;
  if (e.startsWith("call-")) return true;
  if (e.startsWith("unknown-")) return true;
  if (e.startsWith("retired-")) return true;
  return false;
}

async function findLeadByPhone(userId: string, phone10: string) {
  if (!phone10) return null;

  // Lead.phone is a string; it may be stored as "355-541-6855" or "3555416855".
  // We'll match by "endsWith" / "contains" on the 10 digits.
  const found = await prisma.lead.findFirst({
    where: {
      userId,
      OR: [{ phone: { contains: phone10 } }, { phone: { endsWith: phone10 } }],
    },
    orderBy: { createdAt: "desc" },
  });

  return found ?? null;
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let data: any;

    // Handle both JSON and FormData submissions
    if (contentType.includes("application/json")) {
      data = await req.json();
    } else {
      const formData = await req.formData();
      data = Object.fromEntries(formData.entries());
    }

    const rawName = (data.name ?? "").toString().trim();
    const emailRaw = (data.email ?? "").toString().trim().toLowerCase();
    const phoneRaw = (data.phone ?? "").toString().trim();
    const message = (data.message ?? "").toString().trim();
    const source = (data.source ?? "").toString().trim() || "unknown";


    // 🔐 Tenant guard (multi-user safe)
    const session = await getServerSession(authOptions);
    const userId =
      (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    const userEmail =
      (session?.user as any)?.email ? String((session?.user as any).email).trim().toLowerCase() : "";

    if (!userId || !userEmail) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const phone10 = normalizePhone10(phoneRaw) || "";
    const hasRealEmail = isValidEmail(emailRaw) && !isSyntheticEmail(emailRaw);

    // ✅ Name is required in Prisma (Lead.name)
    const fallbackFromEmail = emailRaw.includes("@") ? emailRaw.split("@")[0] : "Workforce Lead";
    const name = rawName || fallbackFromEmail || "Workforce Lead";

    // If caller gives NO email, keep existing behavior (400) unless you want phone-only via /api/leads.
    // (Phone-only leads should go through Twilio/Office routes which already handle placeholders safely.)
    
// Email may be missing prior to confirmation; phone-first merge should handle this.


    // ------------------------------------------------------------
    // ✅ PHONE-FIRST MERGE (prevents duplicates across pipelines)
    // If we have a REAL email and a phone:
    // - If a synthetic/placeholder lead already exists for this phone, upgrade it to the real email.
    // - If the real email already exists on another lead, bind that lead to the phone and retire the placeholder lead.
    // ------------------------------------------------------------
    if (hasRealEmail && phone10) {
      const byPhone = await findLeadByPhone(userId, phone10);

      if (byPhone && isSyntheticEmail(byPhone.email)) {
        // Try to upgrade placeholder lead -> real email.
        try {
          const upgraded = await prisma.lead.update({
            where: { id: byPhone.id },
            data: {
              userId,
              name: rawName ? name : byPhone.name,
              email: emailRaw,
              phone: phoneRaw || byPhone.phone || null,
              message: message || byPhone.message || null,
              source: byPhone.source || source,
            },
          });

          console.log("[api/leads] PHONE-FIRST: upgraded placeholder lead to real email:", {
            id: upgraded.id,
            email: upgraded.email,
            source: upgraded.source,
          });

          return NextResponse.json({ success: true, lead: upgraded, merged: true });
        } catch (e: any) {
          // If email is already taken, bind the email-lead to this phone and retire the placeholder.
          const byEmail = await prisma.lead.findFirst({ where: { email: emailRaw, ...(userId ? { userId } : {}) } });

          if (byEmail) {
            const updatedEmailLead = await prisma.lead.update({
              where: { id: byEmail.id },
              data: {
                name: rawName ? name : byEmail.name,
                phone: phoneRaw || byEmail.phone || null,
                message: message || byEmail.message || null,
                source: byEmail.source || source,
              },
            });

            // Retire the placeholder lead's email (NO deletes; keeps history)
            await prisma.lead
              .update({
                where: { id: byPhone.id },
                data: { email: `retired-${byPhone.id}@infinityai.local` },
              })
              .catch(() => null);

            console.log("[api/leads] PHONE-FIRST: email existed; bound phone to email lead + retired placeholder:", {
              emailLeadId: updatedEmailLead.id,
              placeholderId: byPhone.id,
            });

            return NextResponse.json({ success: true, lead: updatedEmailLead, merged: true });
          }

          // If we couldn't find byEmail, rethrow.
          throw e;
        }
      }

      // If we found a real-email lead by phone already, just update it (no duplicate).
      if (byPhone && !isSyntheticEmail(byPhone.email)) {
        const updated = await prisma.lead.update({
          where: { id: byPhone.id },
          data: {
              userId,
              name: rawName ? name : byPhone.name,
            phone: phoneRaw || byPhone.phone || null,
            message: message || byPhone.message || null,
            source: byPhone.source || source,
          },
        });

        console.log("[api/leads] PHONE-FIRST: updated existing real lead by phone:", {
          id: updated.id,
          email: updated.email,
          source: updated.source,
        });

        return NextResponse.json({ success: true, lead: updated, merged: true });
      }
    }

    // ------------------------------------------------------------
    // Default behavior: upsert by email
    // ------------------------------------------------------------
    const lead = await prisma.lead.upsert({
      where: { userId_email: { userId, email: emailRaw } },
      create: {
        userId,
        name,
        email: emailRaw,
        phone: phoneRaw || null,
        message: message || null,
        source,
      },
      update: {
        name: rawName ? name : undefined,
        phone: phoneRaw || undefined,
        message: message || undefined,
        source: source || undefined,
      },
    });;

    console.log("[api/leads] Lead saved/updated successfully:", {
      id: lead.id,
      email: lead.email,
      source: lead.source,
    });

    return NextResponse.json({ success: true, lead });
  } catch (err) {
    console.error("[api/leads] Error creating/updating lead:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
