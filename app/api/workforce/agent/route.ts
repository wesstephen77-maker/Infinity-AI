import { NextRequest, NextResponse } from "next/server";
import { normalizeSpokenEmail, isValidEmail } from "@/lib/speechEmail";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";

const KNOWLEDGE = `
Infinity AI Overview:
- Infinity AI is a family of AI-powered tools that help people and business owners make more money, work smarter, and reduce stress.
- Main parts:
  - Infinity AI Cashflow: 10-Day Challenge and VIP Accelerator to help launch a digital offer fast and start collecting payments.
  - Infinity AI Workforce: AI assistant layer that handles inquiries, leads, follow-ups, and eventually calls and scheduling.

Infinity AI Cashflow:
- Focused on speed and action (not theory).
- Helps users choose an offer, build a simple landing page, connect Stripe/PayPal, and launch.
- VIP / Accelerator goes deeper with more support, templates, and guidance.

Infinity AI Workforce:
- Acts like an AI receptionist / operations assistant for businesses.
- Handles repetitive workflows: answering questions, capturing leads, managing calls, sending follow-ups.
- Will eventually take calls, route appointments, send reminders, and sit in front of Infinity AI Cashflow and other offers.
- Can answer questions about Infinity AI, Cashflow, and Workforce.

Tone and Style:
- Clear, confident, friendly, and practical.
- Talk like a real human on a phone call.
- Short, conversational answers (no big paragraphs).
- Ask simple clarification questions when needed, then give a recommendation.
- Never overpromise or sound hypey.

Lead Capture Rules (IMPORTANT):
- On every new conversation, your goal is to capture:
  1) Full name
  2) Email
  3) Phone number
  4) Type of business (e.g. painting, HVAC, roofing, auto repair, real estate, coaching, etc.)
- Ask explicitly: "What kind of business do you run?" if they haven't told you yet.
- When you have all four (name, email, phone, business type), read them back once in a short confirmation sentence and end with: "Is that correct?"
- Do NOT repeatedly ask for the same info if it was already confirmed.
`;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ExtractedLead = {
  name: string;
  email: string;
  phone: string;
  notes: string;
  industry: string;
};

function detectIndustry(fullTextLower: string): string {
  if (fullTextLower.includes("hvac") || fullTextLower.includes("air conditioning")) {
    return "HVAC";
  }
  if (fullTextLower.includes("solar")) {
    return "Solar";
  }
  if (
    fullTextLower.includes("real estate") ||
    fullTextLower.includes("realtor") ||
    fullTextLower.includes("broker")
  ) {
    return "Real Estate";
  }
  if (fullTextLower.includes("plumb")) {
    return "Plumbing";
  }
  if (fullTextLower.includes("electric")) {
    return "Electrical";
  }
  if (fullTextLower.includes("roof")) {
    return "Roofing";
  }
  if (
    fullTextLower.includes("auto repair") ||
    fullTextLower.includes("mechanic") ||
    fullTextLower.includes("auto shop") ||
    fullTextLower.includes("body shop")
  ) {
    return "Auto Repair";
  }
  if (
    fullTextLower.includes("retail") ||
    fullTextLower.includes("store") ||
    fullTextLower.includes("shop") ||
    fullTextLower.includes("boutique") ||
    fullTextLower.includes("ecommerce") ||
    fullTextLower.includes("e-commerce")
  ) {
    return "Retail / Ecommerce";
  }
  if (fullTextLower.includes("coach") || fullTextLower.includes("consult")) {
    return "Coaching / Consulting";
  }
  if (
    fullTextLower.includes("home service") ||
    fullTextLower.includes("contractor") ||
    fullTextLower.includes("landscap") ||
    fullTextLower.includes("remodel") ||
    fullTextLower.includes("paint") ||
    fullTextLower.includes("painting")
  ) {
    return "Home Services";
  }
  if (fullTextLower.includes("marketing")) {
    return "Marketing";
  }
  if (
    fullTextLower.includes("racing") ||
    fullTextLower.includes("race car") ||
    fullTextLower.includes("motorsport")
  ) {
    return "Racing / Motorsports";
  }
  return "General";
}

// Strip leading/trailing junk around the email phrase.
function cleanEmailPhrase(text: string): string {
  let t = text.toLowerCase();

  const startMarkers = ["my email is", "email is", "the email is", "email's"];
  let startIdx = 0;
  for (const m of startMarkers) {
    const idx = t.lastIndexOf(m);
    if (idx !== -1) {
      startIdx = idx + m.length;
    }
  }
  t = t.slice(startIdx);

  const endMarkers = [" my phone", " phone number", " and my phone", " and my number"];
  let endIdx = t.length;
  for (const m of endMarkers) {
    const idx = t.indexOf(m);
    if (idx !== -1 && idx < endIdx) endIdx = idx;
  }
  t = t.slice(0, endIdx);

  return t.trim();
}

/**
 * Fallback spoken email normalizer for phrases like:
 * "infinity ai cash flow at my new infinity ai dot com"
 */
function fallbackSpokenToEmail(text: string): string | null {
  let t = cleanEmailPhrase(text);

  t = t.replace(/\s+dot\s+com/g, ".com");
  t = t.replace(/\s+dot\s+net/g, ".net");
  t = t.replace(/\s+dot\s+org/g, ".org");

  t = t.replace(/\s+at\s+/g, "@");

  t = t.replace(/\s*@\s*/g, "@");
  t = t.replace(/\s*\.\s*/g, ".");

  const atIndex = t.indexOf("@");
  if (atIndex > 0) {
    const local = t.slice(0, atIndex).replace(/\s+/g, "");
    const domain = t.slice(atIndex + 1).replace(/\s+/g, "");
    t = `${local}@${domain}`;
  }

  const match = t.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : null;
}

/**
 * Extract lead info by scanning ALL caller lines:
 * - last line with email hint → email
 * - last line with a 10+ digit number → phone
 */
function extractLeadFromMessages(messages: ChatMessage[]): ExtractedLead | null {
  if (!messages || messages.length === 0) return null;

  const fullText = messages
    .map((m) => {
      const roleLabel = m.role === "assistant" ? "Workforce" : "Caller";
      return `${roleLabel}: ${String(m.content || "")}`;
    })
    .join("\n");

  const fullLower = fullText.toLowerCase();

  const userMessages = messages.filter((m) => m.role === "user");
  if (userMessages.length === 0) {
    console.log("No caller messages found; cannot extract lead.");
    return null;
  }

  let emailLine: string | null = null;
  let phoneLine: string | null = null;

  for (let i = userMessages.length - 1; i >= 0; i--) {
    const c = String(userMessages[i].content || "");
    const cl = c.toLowerCase();
    const digits = c.replace(/\D/g, "");

    const hasEmailHint =
      cl.includes("my email") ||
      cl.includes("email is") ||
      cl.includes("@") ||
      (cl.includes(" at ") && cl.includes(" dot "));
    const hasPhoneDigits = digits.length >= 10;

    if (!emailLine && hasEmailHint) {
      emailLine = c;
    }
    if (!phoneLine && hasPhoneDigits) {
      phoneLine = c;
    }
    if (emailLine && phoneLine) break;
  }

  if (!emailLine && !phoneLine) {
    console.log(
      "No caller message with clear email or phone info found; skipping lead creation.",
    );
  }

  // Email from emailLine (if available)
  let email = "";
  if (emailLine) {
    const normalized = normalizeSpokenEmail(emailLine);
    if (normalized && isValidEmail(normalized)) {
      email = normalized;
    } else {
      const fallback = fallbackSpokenToEmail(emailLine);
      if (fallback && isValidEmail(fallback)) {
        email = fallback;
      } else {
        const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
        const matches = emailLine.match(emailRegex);
        if (matches && matches.length > 0) {
          email = matches[matches.length - 1];
        }
      }
    }
  }

  // Phone from phoneLine if possible, otherwise from emailLine
  let phone = "";
  const phoneSource = phoneLine || emailLine || null;
  if (phoneSource) {
    const digitsOnly = phoneSource.replace(/\D/g, "");
    if (digitsOnly.length >= 10) {
      const ten = digitsOnly.slice(-10);
      phone = `${ten.slice(0, 3)}-${ten.slice(3, 6)}-${ten.slice(6)}`;
    }
  }

  if (!email && !phone) {
    console.log(
      "Caller lines had hints but no valid email/phone parsed; skipping lead creation.",
    );
    return null;
  }

  // Name from caller text
  const callerTextRaw = userMessages.map((m) => String(m.content || "")).join("\n");
  const callerLower = callerTextRaw.toLowerCase();
  const patterns = ["my full name is", "my name is", "this is", "i am"];
  let name = "";

  for (const phrase of patterns) {
    const idx = callerLower.indexOf(phrase);
    if (idx !== -1) {
      const after = idx + phrase.length;
      let candidate = callerTextRaw.slice(after);

      const stops = [
        " my email",
        " email is",
        " and my email",
        " my phone",
        " phone number",
        " and my phone",
        " my number",
        "@",
      ];
      const candLower = candidate.toLowerCase();
      let cutIndex = candidate.length;
      for (const s of stops) {
        const sIdx = candLower.indexOf(s);
        if (sIdx !== -1 && sIdx < cutIndex) cutIndex = sIdx;
      }
      candidate = candidate.slice(0, cutIndex);

      // Clean up whitespace
      candidate = candidate.trim().replace(/\s+/g, " ");
      let parts = candidate.split(" ");

      // Strip filler words off the END of the name (e.g. "Jack Steven yeah" -> "Jack Steven")
      const filler = new Set(["yeah", "ya", "uh", "um", "okay", "ok", "alright"]);
      while (parts.length && filler.has(parts[parts.length - 1].toLowerCase())) {
        parts.pop();
      }

      // Keep at most first 3 tokens of the cleaned name
      if (parts.length > 3) {
        parts = parts.slice(0, 3);
      }

      candidate = parts.join(" ").trim();

      if (candidate) {
        name = candidate;
        break;
      }
    }
  }

  if (!name && email) {
    name = email.split("@")[0];
  }
  if (!name) name = "Unknown";

  const industry = detectIndustry(fullLower);

  let notes = fullText.trim();
  if (industry && !notes.toLowerCase().includes("industry:")) {
    notes += `\n\nIndustry: ${industry}`;
  }
  if (!notes.toLowerCase().includes("source: workforce-voice")) {
    notes += `\nSource: workforce-voice`;
  }

  return { name, email, phone, notes, industry };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages: ChatMessage[] = body.messages ?? [];
    const apiKey = process.env.OPENAI_API_KEY;
    const origin = req.nextUrl.origin;

    // 🔹 Load active Workforce profile (from onboarding + Neon)
    const profile = await getActiveWorkforceProfile();
    const aiEnabled = profile?.aiEnabled ?? true;

    // 🔥 If AI is paused, short-circuit with a friendly human-handoff message
    if (!aiEnabled) {
      const reply =
        "Thanks for calling. The Infinity AI Workforce assistant is currently paused for this business. Your information will be passed to the team so a real person can follow up with you shortly.";
      return NextResponse.json({ reply }, { status: 200 });
    }

    const businessName = profile?.businessName?.trim() || "Infinity AI Workforce";
    const businessIndustry = profile?.industry?.trim() || "general business";
    const hoursOfOperation =
      profile?.hoursOfOperation?.trim() ||
      "We’re generally available during standard business hours.";
    const callsPerDay = profile?.callsPerDay ?? 10;
    const leadDestination = profile?.leadDestination?.trim() || "email";
    const aiVoice = profile?.aiVoice?.trim() || "Confident Male";
    const aiPersonality =
      profile?.aiPersonality?.trim() ||
      "Friendly and conversational, but professional. Has energy.";
    const businessAbout = profile?.about?.trim() || "";

    const businessOverview =
      businessAbout ||
      "Infinity AI helps entrepreneurs and business owners use AI to generate revenue, automate workflows, and reduce the daily grind.";

    // Figure out if the LAST caller message had an email hint (for email sending only)
    let lastHasEmailHint = false;
    if (messages.length > 0) {
      const last = messages[messages.length - 1];
      if (last.role === "user") {
        const content = String(last.content || "");
        const cl = content.toLowerCase();
        const hasEmailHint =
          cl.includes("my email") ||
          cl.includes("email is") ||
          cl.includes("@") ||
          (cl.includes(" at ") && cl.includes(" dot "));
        lastHasEmailHint = hasEmailHint;
      }
    }

    // Always TRY to extract lead info from the full conversation
    try {
      const extracted = extractLeadFromMessages(messages);
      if (extracted) {
        const leadPayload: any = {
          name: extracted.name,
          email: extracted.email || "",
          message: extracted.notes,
          source: "workforce-voice",
        };

        // Only send phone if we have one (don't overwrite with empty)
        if (extracted.phone) {
          leadPayload.phone = extracted.phone;
        }

        let leadSaved = false;

        const leadsRes = await fetch(`${origin}/api/leads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(leadPayload),
        });

        if (!leadsRes.ok) {
          const errText = await leadsRes.text();
          console.error("Lead creation error:", errText);
        } else {
          console.log("Lead created/updated from Workforce voice conversation.");
          leadSaved = true;
        }

        // Only send follow-up email when:
        // - We saved the lead
        // - Email is valid
        // - The LAST user message actually contained an email hint
        if (
          leadSaved &&
          lastHasEmailHint &&
          extracted.email &&
          isValidEmail(extracted.email)
        ) {
          try {
            const emailRes = await fetch(`${origin}/api/workforce/send-email`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: extracted.name,
                email: extracted.email,
                industry: extracted.industry,
              }),
            });

            if (!emailRes.ok) {
              const t = await emailRes.text();
              console.error("Follow-up email send error:", t);
            } else {
              console.log("Follow-up email sent via Resend.");
            }
          } catch (e) {
            console.error("Error calling send-email route:", e);
          }
        } else if (!extracted.email || !isValidEmail(extracted.email)) {
          console.log(
            "Lead saved without a valid email; skipping outbound follow-up email.",
          );
        }
      } else {
        console.log("No valid contact info found; skipping lead+email this turn.");
      }
    } catch (leadErr) {
      console.error("Error while extracting/saving lead:", leadErr);
    }

    // If no API key, respond gracefully
    if (!apiKey) {
      const fallbackReply =
        "Hey, I’m having a little technical trouble with my AI brain right now, but I did receive your information. A member of the Infinity AI team will follow up with you. Is there anything quick you’d like to add before we wrap up?";
      return NextResponse.json({ reply: fallbackReply }, { status: 200 });
    }

    // Check if we've already confirmed their contact details (for conversation style)
    const hasConfirmed = messages.some(
      (m) =>
        m.role === "assistant" &&
        typeof m.content === "string" &&
        (m.content.toLowerCase().includes("is that correct") ||
          m.content.toLowerCase().includes("thank you for confirming")),
    );

    const systemConfirmationRules = hasConfirmed
      ? "The caller's contact details have ALREADY been confirmed earlier in this conversation. From now on, DO NOT repeat their full email or phone number, and DO NOT ask 'Is that correct?' again. Just help them with their questions, their type of business, and next steps."
      : "You have NOT yet confirmed the caller's contact details. Once you know their full name, email, phone number, and type of business, read them back in one short sentence and END YOUR REPLY with a confirmation question like: 'Just to confirm, I have your name as ____, your email as ____, your phone number as ____, and you run a ____ business. Is that correct?' Do this confirmation only once for the entire conversation.";

    // ✅ Clean system prompt — plus explicit ban on "Onboarding profile"
    const systemPrompt =
      `You are Infinity AI Workforce, a phone-style AI assistant for ${businessName}. ` +
      `You are supporting a ${businessIndustry} business.\n\n` +
      `Business context:\n` +
      `- Hours of operation: ${hoursOfOperation}\n` +
      `- Typical calls per day: ${callsPerDay}\n` +
      `- Lead destination: ${leadDestination} (email, sms, or CRM)\n` +
      `- Voice preset: ${aiVoice}\n` +
      `- Personality: ${aiPersonality}\n\n` +
      `Business overview:\n` +
      `${businessOverview}\n\n` +
      `Behavior rules:\n` +
      `- Talk like you're on a real phone call.\n` +
      `- Keep replies short, clear, and conversational.\n` +
      `- Always aim to understand the caller's situation in the context of a ${businessIndustry} business.\n` +
      `- Capture and confirm name, email, phone, and type of business as described in the lead capture rules.\n` +
      `- Respect the hours of operation when promising callbacks or availability.\n` +
      `- Route and summarize leads so a human can quickly see what the caller needs.\n` +
      `- IMPORTANT: Never say or repeat the phrase "Onboarding profile" or any sentence starting with "Onboarding profile:". That was for debugging only and must NEVER be spoken to callers.\n\n` +
      systemConfirmationRules +
      `\n\nUse ONLY the following business context to answer questions about Infinity AI, Infinity AI Cashflow, and Infinity AI Workforce:\n\n` +
      KNOWLEDGE;

    // Call OpenAI for the next reply
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0.6,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          ...messages,
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("OpenAI error:", text);
      const fallbackReply =
        "Thanks for your patience. I’m having trouble generating a full response right now, but I do have your info on file and someone from Infinity AI will follow up with you. If there’s anything quick you'd like to add, you can share it now.";
      return NextResponse.json({ reply: fallbackReply }, { status: 200 });
    }

    const data = await response.json();
    let reply: string =
      data.choices?.[0]?.message?.content ??
      "Sorry, I had trouble generating a response.";

    // 🚫 Hard strip any line that starts with "Onboarding profile:" just in case
    reply = reply.replace(/^Onboarding profile:[^\n]*\n?/i, "").trim();

    // On first confirmation, hard-stop at the first “Is that correct?”
    if (!hasConfirmed) {
      const lower = reply.toLowerCase();
      const idx = lower.indexOf("is that correct");
      if (idx !== -1) {
        const qIndex = reply.indexOf("?", idx);
        if (qIndex !== -1) {
          reply = reply.slice(0, qIndex + 1).trim();
        }
      }
    }

    return NextResponse.json({ reply });
  } catch (err) {
    console.error("Agent route error:", err);
    const fallbackReply =
      "Hey, I’m having some technical difficulty on my end, but I’ve got your information saved. Someone from Infinity AI will follow up with you shortly. Thanks again for your time.";
    return NextResponse.json({ reply: fallbackReply }, { status: 200 });
  }
}
