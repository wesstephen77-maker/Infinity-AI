import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const maskEmail = (e: string) => {
  const [u, d] = e.split("@");
  if (!u || !d) return e;
  const maskedUser = u.length <= 3 ? u[0] + "***" : u.slice(0,3) + "***";
  return `${maskedUser}@${d}`;
};

async function extractEmail(req: NextRequest) {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const body = await req.json().catch(() => ({} as any));
    return typeof body?.email === "string" ? body.email.trim() : null;
  }
  const form = await req.formData();
  const v = form.get("email");
  return typeof v === "string" ? v.trim() : null;
}

// Cache whether the 'source' column exists on Subscriber
let HAS_SOURCE_COL: boolean | null = null;
async function ensureSourceColFlag() {
  if (HAS_SOURCE_COL !== null) return HAS_SOURCE_COL;
  try {
    const rows1 = await prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema='public' AND table_name='Subscriber'`;
    const rows2 = await prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema='public' AND table_name='subscriber'`;
    const cols = [...rows1, ...rows2].map(r => r.column_name.toLowerCase());
    HAS_SOURCE_COL = cols.includes("source");
  } catch {
    HAS_SOURCE_COL = false;
  }
  return HAS_SOURCE_COL;
}

export async function POST(req: NextRequest) {
  const base = new URL("/", req.url);
  const isJSON = (req.headers.get("content-type") || "").includes("application/json");

  const email = await extractEmail(req);
  if (!email || !isValidEmail(email)) {
    const msg = "Invalid email";
    return isJSON
      ? NextResponse.json({ ok:false, error: msg }, { status:400 })
      : NextResponse.redirect(new URL(`/thank-you?error=${encodeURIComponent(msg)}`, base), 303);
  }

  try {
    await prisma.$queryRaw`SELECT 1`;

    // 1) If already exists, return "already" WITHOUT throwing
    const existing = await prisma.subscriber.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return isJSON
        ? NextResponse.json({ ok:true, already:true })
        : NextResponse.redirect(new URL(`/thank-you?already=1&email=${encodeURIComponent(maskEmail(email))}`, base), 303);
    }

    // 2) Create new
    const data: any = { email };
    if (await ensureSourceColFlag()) data.source = "coming-soon";
    await prisma.subscriber.create({ data });

    return isJSON
      ? NextResponse.json({ ok:true, already:false })
      : NextResponse.redirect(new URL(`/thank-you?ok=1&email=${encodeURIComponent(maskEmail(email))}`, base), 303);

  } catch (err) {
    console.error("[subscribe] error:", err);
    const msg = "Internal error";
    return isJSON
      ? NextResponse.json({ ok:false, error: msg }, { status:500 })
      : NextResponse.redirect(new URL(`/thank-you?error=${encodeURIComponent(msg)}`, base), 303);
  }
}
