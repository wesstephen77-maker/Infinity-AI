import { NextResponse } from "next/server";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { sendSms } from "@/lib/twilioClient";
import { flags } from "@/lib/workforce/flags";
import { getOrCreateAutomationSettings } from "@/lib/workforce/automationSettings";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { generateAiMessage } from "@/lib/workforce/ai/generate";
import type { ComposeContext } from "@/lib/workforce/ai/types";

function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function parseInfinityApptMeta(description: string) {
  try {
    const text = (description || "").toString();
    const start = text.indexOf("---- INFINITY_APPT_META ----");
    const end = text.indexOf("---- /INFINITY_APPT_META ----");
    if (start === -1 || end === -1 || end <= start) return null;

    const block = text
      .slice(start, end)
      .split("\n")
      .map((l) => l.trim());

    const get = (key: string) => {
      const line = block.find((l) => l.startsWith(key + "="));
      return line ? line.slice(key.length + 1).trim() : "";
    };

    // Support both legacy keys and newer keys without changing stored events
    const name = get("name") || get("patientName");
    const phone = get("phone") || get("patientPhone");
    const email = get("email") || get("patientEmail");
    const reason = get("reason");

    return { name, phone, email, reason };
  } catch {
    return null;
  }
}

function toE164(phoneRaw: string) {
  const raw = String(phoneRaw || "").trim();
  const d = raw.replace(/[^0-9]/g, "");
  if (d.length === 10) return "+1" + d;
  if (d.length === 11 && d.startsWith("1")) return "+" + d;
  if (raw.startsWith("+")) return raw;
  return d ? "+" + d : "";
}

function parseEventStart(e: any): Date | null {
  const s = e?.start?.dateTime || e?.start?.date || "";
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export async function POST(req: Request) {
  const secret = process.env.INFINITY_AUTOPILOT_SECRET || "";
  const enabled = (process.env.INFINITY_AUTOPILOT_ENABLED || "").toLowerCase() === "true";

  if (!secret) return jsonError("Autopilot secret not configured.", 500);

  const provided = req.headers.get("x-infinityai-autopilot-secret") || "";
  if (provided !== secret) return jsonError("Forbidden.", 403);

  if (!enabled) {
    return NextResponse.json({ ok: true, enabled: false });
  }

  if (!flags.sms) {
    return NextResponse.json({ ok: true, enabled: true, sms: false });
  }

  const now = new Date();
  const timeMin = now.toISOString();
  const timeMax = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();

  const providers = ["google-office", "google-business"] as const;

  let attempted = 0;
  let sent = 0;

  for (const provider of providers) {
    const conns = await prisma.calendarConnection.findMany({
      where: { provider, refreshToken: { not: null } },
    });

    for (const conn of conns) {
      const settings = await getOrCreateAutomationSettings(conn.userId);
      if (!settings.enabled || !settings.appointmentSmsEnabled) continue;

      // Load profile for this user (keeps messages aligned with About/brand)
      let businessName = "Infinity AI Workforce";
      let businessIndustry = "";
      let businessAbout = "";
      try {
        const prof = await getActiveWorkforceProfile(conn.userId);
        if (prof) {
          businessName = (prof as any)?.businessName ? String((prof as any).businessName).trim() : businessName;
          businessIndustry = (prof as any)?.industry ? String((prof as any).industry).trim() : "";
          businessAbout = (prof as any)?.about ? String((prof as any).about).trim() : "";
        }
      } catch {
        // ignore
      }

      const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
      );

      oauth2.setCredentials({
        access_token: conn.accessToken || undefined,
        refresh_token: conn.refreshToken || undefined,
      });

      const calendar = google.calendar({ version: "v3", auth: oauth2 });

      const resp = await calendar.events.list({
        calendarId: conn.calendarId || "primary",
        timeMin,
        timeMax,
        singleEvents: true,
        orderBy: "startTime",
        maxResults: 50,
      });

      for (const e of resp.data.items || []) {
        const start = parseEventStart(e);
        if (!start) continue;

        const meta = parseInfinityApptMeta(e.description || "");
        const phone = meta?.phone ? toE164(meta.phone) : "";
        if (!phone) continue;

        const minutesAway = (start.getTime() - now.getTime()) / 60000;

        for (const offset of settings.appointmentOffsetsMinutes || []) {
          const windowMin = offset - 5;
          const windowMax = offset + 5;
          if (minutesAway < windowMin || minutesAway > windowMax) continue;

          const key = `gcal:${provider}:${e.id}:appt_reminder:${offset}`;

          // Idempotency (prevents duplicates)
          try {
            await prisma.automationEventLog.create({
              data: {
                userId: conn.userId,
                key,
                channel: "sms",
                kind: "appt_reminder",
              },
            });
          } catch {
            continue;
          }

          attempted++;

          const apptTitle = (e.summary || "your appointment").toString();


          // Build AI context
          const ctx: ComposeContext = {
            channel: "sms",
            box: "appointments",
            intent: "appointment reminder",
            businessName,
            businessIndustry,
            businessAbout,
            name: meta?.name || "",
            phone: meta?.phone || "",          
            email: meta?.email || "",
            appointmentTitle: apptTitle,
            offsetMinutes: Math.round(offset),
};          const goal = "Send an appointment reminder SMS that gets a confirmation or reschedule";

          const userPrompt = [
            `Appointment: ${apptTitle}`,
            `Minutes until appointment: ${Math.round(offset)}`,
            meta?.reason ? `Reason: ${String(meta.reason)}` : "",
          ].filter(Boolean).join("\n");

          let smsBody = "";
          try {
            const out = await generateAiMessage({
              channel: "sms",
              ctx,
              goal,
              userPrompt,
            });
            smsBody = (out.text || "").trim();
          } catch {
            smsBody = "";
          }

          if (!smsBody) {
            const nm = meta?.name ? `Hi ${meta.name} — ` : "Hi — ";
            smsBody =
              `${nm}reminder: you have ${apptTitle} in about ${Math.round(offset)} minutes. ` +
              `Reply YES to confirm or RESCHEDULE to change it.`;
          }

          try {
            await sendSms(phone, smsBody);
            sent++;
          } catch {
            // swallow send failure (idempotency log prevents retries for this key)
          }
        }
      }
    }
  }

  return NextResponse.json({ ok: true, attempted, sent });
}
