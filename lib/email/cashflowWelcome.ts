import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY as string);

type CashflowProductType = "challenge" | "vip" | string;

export async function sendCashflowWelcomeEmail(options: {
  to: string;
  product: CashflowProductType;
  downloadUrl: string;
}) {
  const { to, product, downloadUrl } = options;

  const from =
    process.env.EMAIL_FROM ||
    "Infinity AI Cashflow <no-reply@mynewinfinityai.com>";

  const subject =
    product === "vip"
      ? "Welcome to Infinity AI Cashflow VIP Accelerator"
      : "Welcome to the Infinity AI Cashflow 10-Day Challenge";

  const html =
    product === "vip"
      ? getVipHtml(downloadUrl)
      : getChallengeHtml(downloadUrl);

  await resend.emails.send({
    from,
    to,
    subject,
    html,
  });
}

function getChallengeHtml(downloadUrl: string): string {
  return `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 16px;">
      <h1>Welcome to the Infinity AI Cashflow 10-Day Challenge</h1>
      <p>Thank you for joining the challenge. Over the next 10 days, you'll learn how to turn AI into real cashflow, step by step.</p>
      <p>Your challenge materials are ready here:</p>
      <p>
        <a href="${downloadUrl}" style="display:inline-block;padding:10px 16px;border-radius:6px;background:#22c55e;color:#fff;text-decoration:none;font-weight:600;">
          Access Your Challenge Materials
        </a>
      </p>
      <p>If you didn't expect this email, you can safely ignore it.</p>
      <p style="margin-top:24px;font-size:12px;color:#64748b;">
        Infinity AI Cashflow<br/>
        Automated email sent by Infinity AI Workforce
      </p>
    </div>
  `;
}

function getVipHtml(downloadUrl: string): string {
  return `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 16px;">
      <h1>Welcome to Infinity AI Cashflow VIP Accelerator</h1>
      <p>You're in. As a VIP, you're getting accelerated strategies, deeper guidance, and higher-level tools to build serious AI-powered income.</p>
      <p>Your VIP materials are ready here:</p>
      <p>
        <a href="${downloadUrl}" style="display:inline-block;padding:10px 16px;border-radius:6px;background:#6366f1;color:#fff;text-decoration:none;font-weight:600;">
          Access Your VIP Program
        </a>
      </p>
      <p>Watch your inbox for further guidance, reminders, and next steps.</p>
      <p style="margin-top:24px;font-size:12px;color:#64748b;">
        Infinity AI Cashflow<br/>
        Automated email sent by Infinity AI Workforce
      </p>
    </div>
  `;
}
