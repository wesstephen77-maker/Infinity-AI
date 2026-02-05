import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function digitsOnly(v: string) {
  return (v || "").replace(/\D/g, "");
}



function normalizePhone10(v: string) {
  const d = digitsOnly(v);
  if (!d) return "";
  if (d.length === 11 && d.startsWith("1")) return d.slice(1);
  if (d.length > 10) return d.slice(-10);
  return d;
}
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const leadId = (searchParams.get("leadId") || "").trim();
    const phoneRaw = (searchParams.get("phone") || "").trim();
    const limit = Math.min(Math.max(Number(searchParams.get("limit") || "50") || 50, 1), 200);

    const phone = normalizePhone10(phoneRaw);
// Tolerant filtering:
    // - If leadId provided: filter by leadId
    // - If phone provided: filter by phone
    // - If both: AND them
    // - If neither: return newest
    const where: any = {};

    if (leadId) where.leadId = leadId;
    if (phone) {
      // CallTranscript.phone is stored normalized (10-digit). Avoid broad "contains" matches.
      where.OR = [
        { phone: { equals: phone } },
        // Safety for older rows that might include country code
        { phone: { endsWith: phone } },
      ];
    }

    const items = await prisma.callTranscript.findMany({
      where: Object.keys(where).length ? where : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    // UI compatibility: some clients expect `transcript`
    const out = (items || []).map((x: any) => ({
      ...x,
      transcript: x?.text ?? x?.transcript ?? "",
    }));

    return NextResponse.json({ ok: true, items: out });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load call logs." },
      { status: 500 }
    );
  }
}
