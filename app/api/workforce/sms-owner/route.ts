import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { sendSms } from "@/lib/twilioClient";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const name: string = body.name ?? "Unknown";
    const email: string = body.email ?? "";
    const phone: string = body.phone ?? "";
    const industry: string = body.industry ?? "General";
    const notes: string = body.notes ?? "";
    const requestedTime: string | undefined = body.requestedTime;

    const profile = await getActiveWorkforceProfile();

    const ownerPhone =
      profile?.companyPhone || process.env.WORKFORCE_OWNER_SMS_FALLBACK;

    if (!ownerPhone) {
      console.warn(
        "[workforce/sms-owner] No owner phone configured. Skipping SMS."
      );
      return NextResponse.json(
        { ok: false, error: "No owner phone configured" },
        { status: 200 }
      );
    }

    let summaryLine = `${name}`;
    if (industry) summaryLine += ` (${industry})`;
    if (phone) summaryLine += ` – ${phone}`;
    if (email) summaryLine += ` – ${email}`;

    let timeLine = "";
    if (requestedTime) {
      timeLine = `Requested time: ${requestedTime}.`;
    } else if (notes.toLowerCase().includes("callback")) {
      timeLine = `Caller requested a callback (see notes).`;
    }

    const notesSnippet =
      notes && notes.length > 220 ? notes.slice(0, 220) + "..." : notes;

    const bodyText =
      `New Infinity AI Workforce lead:\n` +
      `${summaryLine}\n` +
      (timeLine ? `${timeLine}\n` : "") +
      (notesSnippet ? `Notes: ${notesSnippet}` : "");

    await sendSms(ownerPhone, bodyText);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[workforce/sms-owner] Error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal SMS error" },
      { status: 500 }
    );
  }
}
