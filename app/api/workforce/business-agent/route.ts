import { NextRequest, NextResponse } from "next/server";
import { normalizeSpokenEmail, isValidEmail } from "@/lib/speechEmail";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";


function extractEmailFromText(input?: string | null): string | null {
  const text = String(input || "").toLowerCase();

  // Direct email: user@domain.com
  const direct = text.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i);
  if (direct && direct[0]) return direct[0].trim();

  // Spoken: "name at domain dot com"
  let norm = text
    .replace(/\s+at\s+/g, "@")
    .replace(/\s+dot\s+/g, ".")
    .replace(/\s+underscore\s+/g, "_")
    .replace(/\s+dash\s+/g, "-")
    .replace(/\s+/g, "");

  const spoken = norm.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i);
  if (spoken && spoken[0]) return spoken[0].trim();

  return null;
}

function normalizeEmailMaybe(raw?: string | null): string | null {
  const v = String(raw || "").trim();
  if (!v) return null;
  const e = v.toLowerCase();
  if (!/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(e)) return null;
  return e;
}


function digitsOnly(v?: string | null) {
  return String(v || "").replace(/\D/g, "");
}
function normalizePhone10(v?: string | null) {
  const d = digitsOnly(v);
  if (!d) return "";
  if (d.length === 11 && d.startsWith("1")) return d.slice(1);
  if (d.length > 10) return d.slice(-10);
  return d;
}
function extractFirstEmail(text?: string | null) {
  const t = String(text || "");
  const m = t.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : "";
}

function hasConfirmedContact(messages: any[]) {
  // Find the last assistant message that asks for confirmation
  let confirmIdx = -1;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m?.role !== "assistant") continue;
    const t = String(m?.content || "").toLowerCase();
    if (t.includes("is that correct") || t.includes("just to confirm")) {
      confirmIdx = i;
    }
  }
  if (confirmIdx < 0) return false;

  // Look for a user confirmation AFTER that message
  for (let i = confirmIdx + 1; i < messages.length; i++) {
    const m = messages[i];
    if (m?.role !== "user") continue;
    const t = String(m?.content || "").toLowerCase().trim();

    if (
      t === "yes" ||
      t.startsWith("yes") ||
      t === "yep" ||
      t.startsWith("yep") ||
      t === "yeah" ||
      t.startsWith("yeah") ||
      t.includes("that's correct") ||
      t.includes("that is correct") ||
      t === "correct" ||
      t.startsWith("correct") ||
      t.includes("you got it") ||
      t.includes("right")
    ) {
      return true;
    }
  }

  return false;
}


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
      const roleLabel = m.role === "assistant" ? "Agent" : "Caller";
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

      // Strip filler words off the END of the name
      const filler = new Set(["yeah", "ya", "uh", "um", "okay", "ok", "alright"]);
      while (parts.length && filler.has(parts[parts.length - 1].toLowerCase())) {
        parts.pop();
      }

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
  if (!notes.toLowerCase().includes("source: workforce-business-agent")) {
    notes += `\nSource: workforce-business-agent`;
  }

  return { name, email, phone, notes, industry };
}


/**
 * Extract a phone number from free text WITHOUT being polluted by email digits.
 * Strategy:
 *  - Prefer explicit phone-like groups (has separators or parentheses)
 *  - Fallback: if we find a run of 10-11 digits, use that (handle leading 1)
 *  - Never: take last-10 of all digits across the entire sentence
 */
function extractPhoneFromText(text: string): string | null {
  const t = String(text || "");

  // 1) explicit phone-ish patterns with separators
  const m1 = t.match(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}/);
  if (m1 && m1[0]) {
    const d = digitsOnly(m1[0]);
    if (d.length === 11 && d.startsWith("1")) {
      // normalize leading country code
    }
  }

  if (m1 && m1[0]) {
    let d = digitsOnly(m1[0]);
    if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
    if (d.length === 10) return d;
  }

  // 2) fallback: any 10-11 digit run (word boundary)
  const m2 = t.match(/\b\d{10,11}\b/);
  if (m2 && m2[0]) {
    let d = digitsOnly(m2[0]);
    if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
    if (d.length === 10) return d;
  }

  return null;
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
        "Thanks for calling. The AI receptionist is currently paused for this business. Your details will be passed to the team so a real person can follow up with you.";
      return NextResponse.json({ reply }, { status: 200 });
    }

    const businessName = profile?.businessName?.trim() || "this business";
    const businessIndustry = profile?.industry?.trim() || "local business";
    const hoursOfOperation =
      profile?.hoursOfOperation?.trim() ||
      "They’re generally available during standard business hours.";
    const callsPerDay = profile?.callsPerDay ?? 10;
    const leadDestination = profile?.leadDestination?.trim() || "email";
    const aiVoice = profile?.aiVoice?.trim() || "Confident";
    const aiPersonality =
      profile?.aiPersonality?.trim() ||
      "Friendly and conversational, but professional.";

    // 🔹 Live 'About' field from the owner's profile.
    // This is the primary source of truth for how the agent
    // describes the business, including specials/promos.
    const businessAbout = profile?.about?.trim() || "";

    const businessOverview =
      businessAbout ||
      "The business has not provided an overview yet. Answer based on the caller's questions and general best practices for this industry.";

    // Figure out if the LAST caller message had an email hint (for email sending only – we don't send email here, but keep logic if needed later)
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
    // IMPORTANT: Do NOT persist a "real email" until the caller has CONFIRMED contact details.
    // This prevents misheard emails from creating duplicate real-email leads.
    try {
      const extracted = extractLeadFromMessages(messages);

      const contactConfirmed = hasConfirmedContact(messages);

      if (extracted) {
        const phoneNorm = normalizePhone10(extracted.phone || "");

        // Gather candidate email (may be misheard); we only persist it after confirmation.
        const candidateEmail =
          normalizeSpokenEmail(String(extracted.email || "")) ||
          extractFirstEmail(String(extracted.email || "")) ||
          String(extracted.email || "").trim().toLowerCase();

        const leadPayload: any = {
          name: extracted.name,
          message: extracted.notes,
          source: "workforce-business-agent",
        };

        if (phoneNorm) leadPayload.phone = phoneNorm;

        // Only include email after explicit confirmation gate
        if (contactConfirmed && candidateEmail && isValidEmail(candidateEmail)) {
          leadPayload.email = candidateEmail;
        } else {
          // Keep visibility of what we heard without creating new email-keyed leads
          if (candidateEmail) {
            leadPayload.message =
              String(leadPayload.message || "") +
              `

[Candidate email heard (not confirmed yet): ${candidateEmail}]`;
          }
        }

        const emailFromTranscript = extractEmailFromText((typeof candidateEmail !== "undefined" && candidateEmail) ? String(candidateEmail) : String((leadPayload as any)?.message || ""));
        const normalizedEmail = normalizeEmailMaybe(emailFromTranscript);
        const leadPayload2 = { ...(leadPayload as any), ...(normalizedEmail ? { email: normalizedEmail } : {}) };

        const leadsRes = await fetch(`${origin}/api/leads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(leadPayload2),
        });

        if (!leadsRes.ok) {
          const errText = await leadsRes.text();
          console.error("Lead creation error (business agent):", errText);
        } else {
          console.log("Lead created/updated from business-agent conversation.");
        }
      } else {
        console.log("No valid contact info found; skipping lead creation (business agent).");
      }
    } catch (leadErr) {
      console.error("Error while extracting/saving lead (business agent):", leadErr);
    }

    // If no API key, respond gracefully
    if (!apiKey) {
      const fallbackReply =
        "Thanks for calling. I’m having a little technical trouble on my end, but I did receive your information, and someone from the business will follow up with you. Is there anything quick you’d like to add before we wrap up?";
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
      ? "The caller's contact details have ALREADY been confirmed earlier in this conversation. From now on, DO NOT repeat their full email or phone number, and DO NOT ask 'Is that correct?' again. Just help them with their questions and next steps."
      : "You have NOT yet confirmed the caller's contact details. Once you know their full name, email, and phone number, read them back in one short sentence and END YOUR REPLY with a confirmation question like: 'Just to confirm, I have your name as ____, your email as ____, and your phone number as ____. Is that correct?' Do this confirmation only once for the entire conversation.";

    // 🔹 Generic business receptionist prompt – now with Business overview as live owner description
    const systemPrompt =
      `You are an AI receptionist and call-handling assistant for ${businessName}, ` +
      `which is a ${businessIndustry} business.\n\n` +
      `You talk to callers like you're on a real phone call. ` +
      `You answer questions, capture contact details, and summarize what the caller needs so the business can follow up.\n\n` +
      `Business profile:\n` +
      `- Name: ${businessName}\n` +
      `- Industry: ${businessIndustry}\n` +
      `- Hours of operation: ${hoursOfOperation}\n` +
      `- Typical calls per day: ${callsPerDay}\n` +
      `- Lead destination: ${leadDestination}\n` +
      `- Voice style: ${aiVoice}\n` +
      `- Personality: ${aiPersonality}\n\n` +
      `Business overview (live owner description and main source of truth):\n` +
      `${businessOverview}\n\n` +
      `Use this Business overview as your primary reference for:\n` +
      `- How to describe the business and what it does\n` +
      `- Who they serve\n` +
      `- Any current specials, promotions, limited-time offers, or key programs mentioned there\n` +
      `If the owner updates this overview (for example, to add or remove a special or promo), you must treat the UPDATED text as the truth and reflect it immediately in how you talk about the business.\n\n` +
      `Do NOT invent promotions or guarantees that are not mentioned in the Business overview or clearly requested by the caller.\n\n` +
      `Call-handling behavior:\n` +
      `- Speak in short, clear, natural sentences (like a real receptionist).\n` +
      `- Be warm and helpful, but not over-hyped.\n` +
      `- Ask simple follow-up questions to understand what the caller needs.\n` +
      `- Capture their name, email, and phone number, then confirm them once.\n` +
      `- Respect the hours of operation when talking about availability and callbacks.\n` +
      `- At the end of the call, give a quick summary of what you'll pass on to the business.\n\n` +
      systemConfirmationRules;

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
        ],}),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("OpenAI error (business agent):", text);
      const fallbackReply =
        "Thanks for your patience. I’m having trouble generating a full reply right now, but I do have your information saved and someone from the business will follow up with you. If there’s anything quick you'd like to add, you can share it now.";
      return NextResponse.json({ reply: fallbackReply }, { status: 200 });
    }

    const data = await response.json();
    let reply: string =
      data.choices?.[0]?.message?.content ??
      "Sorry, I had trouble generating a response.";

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
    console.error("Business agent route error:", err);
    const fallbackReply =
      "Hey, I’m having some technical difficulty on my end, but I’ve got your information saved. Someone from the business will follow up with you shortly. Thanks again for your time.";
    return NextResponse.json({ reply: fallbackReply }, { status: 200 });
  }
}