// app/api/test-email/route.ts
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

export const runtime = "nodejs";

const RAW_FROM = process.env.EMAIL_FROM ?? "onboarding@resend.dev";
// Normalize non-breaking spaces and trim
const FROM = RAW_FROM.replace(/\u00A0/g, " ").trim();

const resend = new Resend(process.env.RESEND_API_KEY);

type Body = { to?: string; subject?: string; text?: string };

async function parseBody(req: NextRequest): Promise<Body> {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return (await req.json()) as Body;
  }
  if (ct.includes("application/x-www-form-urlencoded")) {
    const raw = await req.text();
    const params = new URLSearchParams(raw);
    return Object.fromEntries(params.entries()) as Body;
  }
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const obj: Record<string, string> = {};
    for (const [k, v] of form.entries()) obj[k] = typeof v === "string" ? v : "";
    return obj as Body;
  }
  try {
    return (await req.json()) as Body;
  } catch {
    return {};
  }
}

function validate({ to, subject, text }: Body): string | null {
  const missing: string[] = [];
  if (!to) missing.push("to");
  if (!subject) missing.push("subject");
  if (!text) missing.push("text");
  // Basic format check for FROM to catch obvious issues before calling Resend
  const ok = /^(?:[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+|.+ <[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>)$/.test(FROM);
  if (!ok) missing.push("valid EMAIL_FROM (server config)");
  return missing.length ? `Missing/invalid: ${missing.join(", ")}` : null;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && typeof err.message === "string") return err.message;
  try { return JSON.stringify(err); } catch { return String(err); }
}

async function sendEmail({ to, subject, text }: Required<Body>): Promise<string | null> {
  const { data, error } = await resend.emails.send({ from: FROM, to, subject, text });
  if (error) throw new Error(getErrorMessage(error));
  return data?.id ?? null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await parseBody(req);
    const err = validate(body);
    if (err) return NextResponse.json({ ok: false, error: err }, { status: 400 });
    const id = await sendEmail(body as Required<Body>);
    return NextResponse.json({ ok: true, id });
  } catch (err: unknown) {
    return NextResponse.json({ ok: false, error: getErrorMessage(err) }, { status: 500 });
  }
}

// Optional: GET tester: /api/test-email?to=...&subject=...&text=...
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const to = searchParams.get("to") || undefined;
    const subject = searchParams.get("subject") || undefined;
    const text = searchParams.get("text") || undefined;

    const err = validate({ to, subject, text });
    if (err) return NextResponse.json({ ok: false, error: err }, { status: 400 });

    const id = await sendEmail({ to: to!, subject: subject!, text: text! });
    return NextResponse.json({ ok: true, id });
  } catch (err: unknown) {
    return NextResponse.json({ ok: false, error: getErrorMessage(err) }, { status: 500 });
  }
}
