import { prisma } from "@/lib/prisma";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

export async function scoreLeadById(leadId: string) {
  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      leadEmails: {
        orderBy: { createdAt: "desc" },
        take: 5, // last few emails
      },
    },
  });

  if (!lead) {
    throw new Error(`Lead not found: ${leadId}`);
  }

  const latestEmailsText = lead.leadEmails
    .map((e) => {
      const dir =
        e.direction === "inbound" ? "CUSTOMER → YOU" : "YOU → CUSTOMER";
      return `${dir}\nSubject: ${e.subject ?? "(no subject)"}\n${e.body}`;
    })
    .join("\n\n---\n\n");

  const transcriptText = lead.transcript ?? "";

  const prompt = `
You are an AI assistant helping score sales leads.

You will receive:
- Lead basic info
- Recent call transcript (if any)
- Recent email thread (if any)

You MUST respond with a single JSON object ONLY, no extra text, in this shape:
{
  "leadScore": number,          // 0-100
  "leadStatus": "cold" | "warm" | "hot" | "readyToBuy",
  "intent": "info" | "pricing" | "support" | "readyToBuy" | "other",
  "sentiment": "positive" | "neutral" | "negative",
  "reason": string              // short human explanation
}

Scoring guidance:
- Ready-to-buy: clearly wants to proceed, asking to sign up, schedule, pay, etc. (85-100, status "readyToBuy").
- Hot: strong interest, asked for pricing/details, likely to close soon. (70-84, status "hot").
- Warm: interested but not committed yet, still exploring. (40-69, status "warm").
- Cold: low engagement or no clear interest yet. (0-39, status "cold").

Lead info:
- Name: ${lead.name ?? "(unknown)"}
- Email: ${lead.email ?? "(unknown)"}
- Phone: ${lead.phone ?? "(unknown)"}
- Source: ${lead.source ?? "(unknown)"}

Recent call transcript:
${transcriptText || "(no transcript)"}

Recent emails (latest first):
${latestEmailsText || "(no emails)"}
`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("Empty response from OpenAI scoring");
  }

  let parsed: {
    leadScore: number;
    leadStatus: string;
    intent: string;
    sentiment: string;
    reason: string;
  };

  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error("Failed to parse scoring JSON", raw);
    throw err;
  }

  const now = new Date();

  await prisma.lead.update({
    where: { id: lead.id },
    data: {
      leadScore: parsed.leadScore ?? 0,
      leadStatus: parsed.leadStatus ?? "cold",
      lastContactAt: now,
      // lastContactType is set by the specific route (call or email)
    },
  });

  // Optionally store intent/sentiment on latest inbound email
  const latestInbound = lead.leadEmails.find(
    (e) => e.direction === "inbound"
  );
  if (latestInbound) {
    await prisma.leadEmail.update({
      where: { id: latestInbound.id },
      data: {
        intent: parsed.intent,
        sentiment: parsed.sentiment,
      },
    });
  }

  return parsed;
}
