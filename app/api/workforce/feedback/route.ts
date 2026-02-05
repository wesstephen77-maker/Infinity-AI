import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY || "");

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message: string | undefined = body.message;
    const contact: string | null | undefined = body.contact ?? null;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json(
        { error: "Feedback message is required." },
        { status: 400 }
      );
    }

    if (!process.env.RESEND_API_KEY) {
      console.error("[workforce/feedback] Missing RESEND_API_KEY env var.");
      return NextResponse.json(
        {
          error:
            "Email service is not configured. RESEND_API_KEY is missing on the server.",
        },
        { status: 500 }
      );
    }

    const textLines = [
      "New Infinity AI Workforce beta feedback received:",
      "",
      message.trim(),
      "",
      "--------",
      `Contact (optional): ${contact || "not provided"}`,
      "",
      "This message was sent automatically from the Workforce Analytics feedback button.",
    ];

    await resend.emails.send({
      from: "Infinity AI Workforce <support@mynewinfinityai.com>",
      to: ["wes@mynewinfinityai.com"],
      subject: "New Infinity AI Workforce Beta Feedback",
      text: textLines.join("\n"),
      replyTo: contact || "wes@mynewinfinityai.com",
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[workforce/feedback] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to send feedback." },
      { status: 500 }
    );
  }
}
