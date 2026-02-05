// app/api/debug-email-from/route.ts
import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function GET() {
  const raw = process.env.EMAIL_FROM ?? "";
  const norm = raw.replace(/\u00A0/g, " ").trim();
  const chars = Array.from(norm).map(c => c.charCodeAt(0));
  return NextResponse.json({ raw, normalized: norm, charCodes: chars });
}
