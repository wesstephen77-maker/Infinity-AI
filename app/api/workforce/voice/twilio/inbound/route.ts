import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { digitsOnly, resolveLeadIdForPhone, resolveLeadBindingForPhoneAny, logCallTranscript } from "@/lib/workforce/calls";

function twiml(xml: string) {
  return new Response(xml, {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  });
    }

export async function POST(req: NextRequest) {
  console.log("[twilio/inbound] HIT");
  try {
    const url = new URL(req.url);

    // Branding fallback for Twilio voice greeting (no NextAuth session here)
    const businessNameForGreeting = (process.env.WORKFORCE_BRAND_NAME || "Infinity AI Workforce").trim();


    // Deterministic binding (outbound can pass leadId; keep it for all Gather rounds)
    const leadIdParam = String(url.searchParams.get("leadId") || "").trim();
    const phoneParam = digitsOnly(String(url.searchParams.get("phone") || "").trim());

    const noteParam = String(url.searchParams.get("note") || "").trim();

    const form = await req.formData();
    const callSid = String(form.get("CallSid") || "").trim();
    const from = digitsOnly(String(form.get("From") || ""));
    const to = digitsOnly(String(form.get("To") || ""));
    const speech = String(form.get("SpeechResult") || "").trim();

    // Prefer From (caller). If blank, fall back to To.
    const phone = phoneParam || from || to || null;

    // Resolve leadId by phone (no session here). Prefer explicit leadId, else best-effort phone binding.
    const binding = !leadIdParam && phone ? await resolveLeadBindingForPhoneAny(phone) : null;
    const leadId = leadIdParam || binding?.leadId || null;
    const userId = binding?.userId || undefined;
    console.log("[twilio/inbound] phone=", phone || undefined, "leadId=", leadId, "callSid=", callSid, "hasSpeech=", Boolean(speech));

    // Always log the inbound call hit (first webhook)
    if (leadId) {
      const meta = [
        "Inbound call received.",
        callSid ? `CallSid: ${callSid}` : null,
        from ? `From: ${from}` : null,
        to ? `To: ${to}` : null,
      ].filter(Boolean).join(" ");

      const noteLine = noteParam ? ` Call instructions: ${noteParam}` : "";
      const metaWithNote = meta + noteLine;

      await logCallTranscript({
        userId,
        leadId,
        direction: "inbound",
        phone: phone || undefined,
        text: metaWithNote,
      });
    }

    // If no SpeechResult yet, ask a question and Gather speech
    if (!speech) {
      const actionUrl = `${url.origin}${url.pathname}?` +
        `leadId=${encodeURIComponent(leadId || "")}` +
        `&phone=${encodeURIComponent(phoneParam || phone || "")}`;
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" speechTimeout="auto" action="${actionUrl}" method="POST">
    <Say voice="Polly.Joanna">Hi, this is ${businessNameForGreeting}. How can we help you today?</Say>
  </Gather>
  <Say voice="Polly.Joanna">Sorry, I didn’t catch that. Please call back anytime.</Say>
</Response>`;
      return twiml(xml);
    }

    // Log what the caller said (second webhook)
    if (leadId) {
      await logCallTranscript({
        userId,
        leadId,
        direction: "inbound",
        phone: phone || undefined,
        text: `Caller said: ${speech}`,
      });
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Thanks. We got your message and will follow up shortly.</Say>
</Response>`;
    return twiml(xml);
  } catch (err: any) {
    console.error("[twilio/inbound] Error:", err);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Sorry, something went wrong. Please try again later.</Say>
</Response>`;
    return twiml(xml);
  }
}
