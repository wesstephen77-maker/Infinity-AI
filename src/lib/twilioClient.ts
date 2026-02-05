import twilio from "twilio";

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_SMS_FROM;

if (!accountSid || !authToken) {
  console.warn(
    "[Twilio] TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not set. Twilio features will be disabled."
  );
}

if (!fromNumber) {
  console.warn(
    "[Twilio] TWILIO_SMS_FROM not set. SMS sending will fail until it is configured."
  );
}

export const twilioClient =
  accountSid && authToken ? twilio(accountSid, authToken) : null;

/**
 * Send a simple SMS message using Twilio.
 */
export async function sendSms(to: string, body: string) {
  if (!twilioClient) {
    console.warn("[Twilio] Twilio client not initialized. Skipping SMS send.");
    return;
  }
  if (!fromNumber) {
    console.warn("[Twilio] TWILIO_SMS_FROM not configured. Skipping SMS send.");
    return;
  }

  try {
    const msg = await twilioClient.messages.create({
      to,
      from: fromNumber,
      body,
    });
    console.log("[Twilio] SMS sent:", {
      to,
      sid: msg.sid,
      status: msg.status,
    });
  } catch (err) {
    console.error("[Twilio] Error sending SMS:", err);
  }
}

/**
 * Create an outbound call from your Twilio number to a target phone.
 * For now this will hit a simple TwiML URL that we'll wire below.
 */
export async function createOutboundCall(to: string, twimlUrl: string) {
  if (!twilioClient) {
    console.warn("[Twilio] Twilio client not initialized. Skipping outbound call.");
    return;
  }
  if (!fromNumber) {
    console.warn("[Twilio] TWILIO_SMS_FROM not configured as caller ID.");
    return;
  }

  try {
    const call = await twilioClient.calls.create({
      to,
      from: fromNumber,
      url: twimlUrl, // Twilio will request this URL to get call instructions (TwiML)
    });
    console.log("[Twilio] Outbound call created:", {
      to,
      sid: call.sid,
      status: call.status,
    });
  } catch (err) {
    console.error("[Twilio] Error creating outbound call:", err);
  }
}
