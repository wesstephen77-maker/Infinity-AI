import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    console.log("📥 Inbound email webhook hit:", body);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err: any) {
    console.error("❌ Inbound email error:", err);
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
}

// Optional: makes browser checks easier
export async function GET() {
  return NextResponse.json({ ok: true, message: "inbound-email endpoint alive" }, { status: 200 });
}
