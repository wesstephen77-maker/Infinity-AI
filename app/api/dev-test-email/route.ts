import { NextRequest, NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/send";
import { DEFAULT_RECIPIENT } from "@/lib/email-config";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const to = searchParams.get("to") || DEFAULT_RECIPIENT;

  const result = await sendEmail({
    to,
    subject: "Infinity AI Test Email",
    html: `
      <h2>Test Email from Infinity AI</h2>
      <p>This is a successful test email delivered to <strong>${to}</strong>.</p>
    `,
  });

  return NextResponse.json({ ...result, to });
}
