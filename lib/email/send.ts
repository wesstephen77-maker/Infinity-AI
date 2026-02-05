import { Resend } from "resend";
import { DEFAULT_RECIPIENT, FROM_ADDRESS } from "../email-config";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail({
  to = DEFAULT_RECIPIENT,
  subject,
  html,
}: {
  to?: string;
  subject: string;
  html: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.error("Missing RESEND_API_KEY");
    return { ok: false, error: "Missing RESEND_API_KEY" };
  }

  try {
    const result = await resend.emails.send({
      from: FROM_ADDRESS,
      to,
      subject,
      html,
    });

    console.log("Email sent:", { to, subject, result });
    return { ok: true, to, from: FROM_ADDRESS, result };
  } catch (err: any) {
    console.error("Failed to send email:", err?.message || err);
    return { ok: false, error: err?.message || "Unknown error" };
  }
}
