import { NextRequest, NextResponse } from "next/server";
import { sendEmail } from "@/lib/email/send";
import { DEFAULT_RECIPIENT } from "@/lib/email-config";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const to = searchParams.get("to") || DEFAULT_RECIPIENT;

  const result = await sendEmail({
    to,
    subject: "Welcome to the Infinity AI 10-Day Cashflow Challenge!",
    html: `
      <h2>Welcome to Infinity AI Cashflow!</h2>
      <p>Congrats — you're officially in!</p>

      <p>Your download materials are here:</p>

      <p>
        <a href="https://mynewinfinityai.com/cashflow/downloads?product=cashflow">
          <strong>Click here to access all Cashflow resources</strong>
        </a>
      </p>

      <p>Let’s get to work building your cashflow machine.</p>

      <p>Best regards,<br/>The Infinity AI Cashflow Team</p>
    `,
  });

  return NextResponse.json({ ...result, to });
}
