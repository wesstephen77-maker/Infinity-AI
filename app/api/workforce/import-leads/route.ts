import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scoreLeadById } from "@/lib/workforce/scoreLead";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

type ImportedLead = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  source?: string | null;
  leadScore?: number | null;
  leadStatus?: string | null;
  lastContactAt?: string | null;
  lastContactType?: string | null;
  message?: string | null;
};

type ImportPayload = {
  leads: ImportedLead[];
  defaultSource?: string;
  autoScore?: boolean;
};

export async function POST(req: NextRequest) {
  try {
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as ImportPayload;

    if (!body || !Array.isArray(body.leads)) {
      return NextResponse.json(
        { error: "Body must be { leads: ImportedLead[] }" },
        { status: 400 }
      );
    }

    const defaultSource = body.defaultSource || "import:csv";
    const autoScore = body.autoScore ?? true;

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    const errors: { email?: string | null; error: string }[] = [];

    for (const raw of body.leads) {
      const email = (raw.email || "").trim().toLowerCase();
      if (!email) {
        skipped++;
        errors.push({ email: raw.email ?? null, error: "Missing email" });
        continue;
      }

      const name = raw.name?.toString().trim() || "";
      const phone = raw.phone?.toString().trim() || null;
      const source = raw.source?.toString().trim() || defaultSource;
      const leadStatus = raw.leadStatus?.toString().trim() || null;
      const lastContactType = raw.lastContactType?.toString().trim() || null;
      const message = raw.message?.toString().trim() || null;

      let lastContactAt: Date | null = null;
      if (raw.lastContactAt) {
        const d = new Date(raw.lastContactAt);
        if (!Number.isNaN(d.getTime())) {
          lastContactAt = d;
        }
      }

      try {
        const existing = await prisma.lead.findFirst({ where: { email, userId } });

        const data = {
          name,
          phone,
          source,
          message,
          lastContactAt,
          lastContactType,
          leadScore:
            typeof raw.leadScore === "number"
              ? Math.round(raw.leadScore)
              : existing?.leadScore ?? null,
          leadStatus:
            leadStatus !== null ? leadStatus : existing?.leadStatus ?? null,
        };

        // Prisma update input cannot accept null for some fields; only set when present
        const cleanedData: Record<string, any> = { ...data };
        if (cleanedData.leadScore === null) delete cleanedData.leadScore;
        if (cleanedData.leadStatus === null) delete cleanedData.leadStatus;

        const lead = existing
          ? await prisma.lead.update({
              where: { userId_email: { userId, email } },
              data: cleanedData,
            })
          : await prisma.lead.create({
              data: {
                email,
                ...cleanedData,
              },
            });

        if (existing) updated++;
        else imported++;

        if (autoScore) {
          try {
            await scoreLeadById(lead.id);
          } catch (scoreErr: any) {
            console.error(
              "[workforce/import-leads] Failed to score lead:",
              email,
              scoreErr
            );
          }
        }
      } catch (err: any) {
        console.error(
          "[workforce/import-leads] Error importing lead:",
          email,
          err
        );
        skipped++;
        errors.push({
          email,
          error: err?.message ?? "Unknown error",
        });
      }
    }

    return NextResponse.json({
      imported,
      updated,
      skipped,
      errors,
    });
  } catch (error: any) {
    console.error("[workforce/import-leads] Error:", error);
    return NextResponse.json(
      { error: "Failed to import leads" },
      { status: 500 }
    );
  }
}
