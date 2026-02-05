import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** Cache which optional columns exist on "Lead" */
let COLS: null | { status: boolean; source: boolean; value: boolean; lastActivityAt: boolean } = null;
async function ensureCols() {
  if (COLS) return COLS;
  const rows = await prisma.$queryRawUnsafe<Array<{ column_name: string }>>(
    `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
    "Lead"
  );
  const s = new Set(rows.map(r => r.column_name));
  COLS = {
    status: s.has("status"),
    source: s.has("source"),
    value: s.has("value"),
    lastActivityAt: s.has("lastActivityAt"),
  };
  return COLS;
}

export async function POST(req: NextRequest) {
  try {
    const { leadId, message } = await req.json();
    if (!leadId) {
      return NextResponse.json({ error: "Missing leadId" }, { status: 400 });
    }

    const cols = await ensureCols();

    // Build a SELECT list that only includes existing columns
    const base = [`"id"`, `"name"`, `"email"`, `"createdAt"`];
    if (cols.status) base.push(`"status"`);
    if (cols.source) base.push(`"source"`);
    if (cols.value) base.push(`"value"`);
    if (cols.lastActivityAt) base.push(`"lastActivityAt"`);

    const sql = `SELECT ${base.join(", ")} FROM "Lead" WHERE "id" = $1 LIMIT 1`;
    const rows = await prisma.$queryRawUnsafe<any[]>(sql, leadId);
    const lead = rows?.[0];
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Local draft generation (keeps moving even without external AI)
    const prompt = (message || "Draft a friendly follow-up email for this lead.").trim();
    const fname = (lead.name || "").split(" ")[0] || "there";
    const status = lead.status ?? "NEW";

    const draft =
`Subject: Quick follow-up from Infinity AI

Hi ${fname},

Thanks for connecting! I wanted to follow up${lead.source ? ` after you came in via ${lead.source}` : ""} and see how I can help you next.

Here’s what I can do for you right away:
• Share a quick overview of how Infinity AI saves reps hours each week
• Set up a short walkthrough tailored to your workflow
${lead.value ? `• Outline a plan to unlock ~$${Number(lead.value).toLocaleString()} in pipeline value` : "• Map out quick wins to boost your pipeline"}

Would you have 10–15 minutes ${new Date().toLocaleDateString()} or tomorrow to take a look?

Best,
Infinity AI Team
—
Lead: ${lead.name} <${lead.email}>
Status: ${status}${lead.source ? ` • Source: ${lead.source}` : ""}`;

    return NextResponse.json({ response: draft });
  } catch (e: any) {
    console.error("[generate-response] error:", e);
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
