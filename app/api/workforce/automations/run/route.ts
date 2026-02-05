import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { runAutomationsForUser } from "@/lib/workforce/automations/runner";
import { simulateAutomationForUser } from "@/lib/workforce/automations/simulate";
import type { AppointmentLite } from "@/lib/workforce/automations/types";

function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

// Keep provider logic consistent with /api/workforce/calendar/events
function providerFromContextRaw(raw: string) {
  const v = (raw || "").toLowerCase().trim();
  return v === "business" ? "google-business" : "google-office";
}

async function fetchAppointmentsForUser(
  userId: string,
  context: "office" | "business",
  days: number,
  max: number
) {
  const provider = providerFromContextRaw(context);

  const conn = await prisma.calendarConnection.findFirst({ where: { userId, provider } });
  if (!conn?.refreshToken) {
    return { ok: false as const, error: "Calendar not connected for this user.", status: 401 };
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
  const calendarId = conn.calendarId || "primary";

  const timeMin = new Date().toISOString();
  const timeMax = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const resp = await calendar.events.list({
    calendarId,
    timeMin,
    timeMax,
    maxResults: max,
    singleEvents: true,
    orderBy: "startTime",
  });

  const appts: AppointmentLite[] = (resp.data.items || [])
    .map((e) => {
      const start = e.start?.dateTime || e.start?.date || "";
      const end = e.end?.dateTime || e.end?.date || "";
      const id = e.id || "";
      if (!id || !start || !end) return null;

      const desc = String(e.description || "");

      // Support both legacy keys (patientName) and new keys (name)
      const metaBlock = (() => {
        try {
          const startIdx = desc.indexOf("---- INFINITY_APPT_META ----");
          const endIdx = desc.indexOf("---- /INFINITY_APPT_META ----");
          if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return null;

          const block = desc.slice(startIdx, endIdx).split("\n").map((l) => l.trim());
          const get = (key: string) => {
            const line = block.find((l) => l.startsWith(key + "="));
            return line ? line.slice(key.length + 1).trim() : "";
          };

          // NEW preferred keys:
          const name = get("name") || get("patientName");
          const phone = get("phone") || get("patientPhone");
          const email = get("email") || get("patientEmail");

          return { name, phone, email };
        } catch {
          return null;
        }
      })();

      // Legacy plain-text parsing: accept "Name:" OR legacy "Patient:"
      const parsedContact = (() => {
        try {
          const mName = desc.match(/\b(Name|Patient)\s*:\s*([^\n\r]+)/i);
          const mPhone = desc.match(/\bPhone\s*:\s*([0-9\-\+\(\)\s]{7,})/i);
          const mEmail = desc.match(/\bEmail\s*:\s*([^\s\n\r]+)/i);

          const name = mName ? String(mName[2] || "").trim() : "";
          const phone = mPhone ? String(mPhone[1] || "").replace(/[^0-9]/g, "").trim() : "";
          const email = mEmail ? String(mEmail[1] || "").trim() : "";

          return { name, phone, email };
        } catch {
          return { name: "", phone: "", email: "" };
        }
      })();

      const leadName = (metaBlock?.name || parsedContact.name || "").trim() || null;
      const leadPhone = (metaBlock?.phone || parsedContact.phone || "").trim() || null;
      const leadEmail = (metaBlock?.email || parsedContact.email || "").trim() || null;

      return {
        id,
        startISO: start,
        endISO: end,
        title: e.summary || "(No title)",
        leadName,
        leadPhone,
        leadEmail,
      } as AppointmentLite;
    })
    .filter(Boolean) as AppointmentLite[];

  return { ok: true as const, appts, calendarId };
}

export async function POST(req: NextRequest) {
  let userId: string | undefined;

  try {
    const session = await getServerSession(authOptions);
    userId = (session as any)?.user?.id as string | undefined;
    if (!userId) return jsonError("Unauthorized", 401);

    const body = await req.json().catch(() => ({}));

    const live = !!body?.live;
    const testMode = !!body?.testMode;

    const context: "office" | "business" =
      String(body?.context || "office").toLowerCase() === "business" ? "business" : "office";

    // TEST MODE: no calendar required, no sends, no logs
    if (testMode) {
      const sim = await simulateAutomationForUser({ userId });
      return NextResponse.json({ ...sim, context });
    }

    const days = Math.max(1, Math.min(30, Number(body?.days || 7)));
    const max = Math.max(1, Math.min(50, Number(body?.max || 25)));

    const fetched = await fetchAppointmentsForUser(userId, context, days, max);
    if (!fetched.ok) return jsonError(fetched.error, fetched.status);

    const report = await runAutomationsForUser({
      userId,
      appointments: fetched.appts,
      live,
    });

    return NextResponse.json({ ...report, context, calendarId: fetched.calendarId });
  } catch (e: any) {
    console.error("POST /api/workforce/automations/run failed:", e);

    const msg = String(e?.message || "");
    const dataErr = String(e?.response?.data?.error || "");
    const isInvalidGrant =
      msg.includes("invalid_grant") ||
      dataErr === "invalid_grant" ||
      (e?.code === 400 && msg.toLowerCase().includes("grant"));

    if (isInvalidGrant) {
      try {
        if (userId) {
          const body = await req.json().catch(() => ({}));
          const context: "office" | "business" =
            String(body?.context || "office").toLowerCase() === "business" ? "business" : "office";
          const provider = providerFromContextRaw(context);

          await prisma.calendarConnection.updateMany({
            where: { userId, provider },
            data: { accessToken: null, refreshToken: null },
          });
        }
      } catch (clearErr) {
        console.error("Failed clearing calendar tokens after invalid_grant:", clearErr);
      }

      return jsonError("Google Calendar authorization expired. Please reconnect your calendar.", 401);
    }

    return jsonError(e?.message || "Automation run failed.", 500);
  }
}
