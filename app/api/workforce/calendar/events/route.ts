import { NextResponse } from "next/server";
import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";

function providerFromContext(url: URL) {
  const raw = (url.searchParams.get("context") || "").toLowerCase().trim();
  return raw === "business" ? "google-business" : "google-office";
}


function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function parseInfinityApptMeta(description: string) {
  try {
    const text = (description || "").toString();
    const start = text.indexOf("---- INFINITY_APPT_META ----");
    const end = text.indexOf("---- /INFINITY_APPT_META ----");
    if (start === -1 || end === -1 || end <= start) return null;

    const block = text.slice(start, end).split("\n").map((l) => l.trim());
    const get = (key: string) => {
      const line = block.find((l) => l.startsWith(key + "="));
      return line ? line.slice(key.length + 1).trim() : "";
    };


    return {
      patientName: get("patientName"),
      patientPhone: get("patientPhone"),
      patientEmail: get("patientEmail"),
      reason: get("reason"),
    };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  let userId: string | undefined;
  try {
    const session = await getServerSession(authOptions);
    userId = (session as any)?.user?.id as string | undefined;

    if (!userId) return jsonError("Not authenticated.", 401);

    const url = new URL(req.url);


    const { searchParams } = url;


    const provider = providerFromContext(url);
    const days = Math.max(1, Math.min(30, Number(searchParams.get("days") || "7")));
    const max = Math.max(1, Math.min(50, Number(searchParams.get("max") || "25")));

    const conn = await prisma.calendarConnection.findFirst({ where: { userId, provider } });

    if (!conn?.refreshToken) return jsonError("Calendar not connected for this user.", 401);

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

    const items = (resp.data.items || []).map((e) => {
      const meta = parseInfinityApptMeta(e.description || "");
      const parsedPatient = (() => {
        try {
          const text = (e.description || "").toString();
          const mName = text.match(/\bPatient\s*:\s*([^\n\r]+)/i);
          const mPhone = text.match(/\bPhone\s*:\s*([0-9\-\+\(\)\s]{7,})/i);
          const mEmail = text.match(/\bEmail\s*:\s*([^\s\n\r]+)/i);

          const patientName = mName ? String(mName[1] || "").trim() : "";
          const patientPhone = mPhone ? String(mPhone[1] || "").replace(/[^0-9]/g, "").trim() : "";
          const patientEmail = mEmail ? String(mEmail[1] || "").trim() : "";

          return { patientName, patientPhone, patientEmail };
        } catch {
          return { patientName: "", patientPhone: "", patientEmail: "" };
        }
      })();
      return {
        id: e.id || "",
        htmlLink: (e as any).htmlLink || "",
        title: e.summary || "(No title)",
        description: e.description || "",
        location: e.location || "",
        start: e.start?.dateTime || e.start?.date || "",
        end: e.end?.dateTime || e.end?.date || "",
        attendees: (e.attendees || []).map((a) => ({
          email: a.email || "",
          displayName: a.displayName || "",
          responseStatus: a.responseStatus || "",
        })),

        // parsed contact fields (if meta present)
        patientName: (meta?.patientName || parsedPatient.patientName || ""),
        patientPhone: (meta?.patientPhone || parsedPatient.patientPhone || ""),
        patientEmail: (meta?.patientEmail || parsedPatient.patientEmail || ""),
        reason: meta?.reason || "",
      };
    });

    return NextResponse.json({ ok: true, items, calendarId });
  } catch (e: any) {
    console.error("GET /api/workforce/calendar/events failed:", e);

    const msg = String(e?.message || "");
    const dataErr = String(e?.response?.data?.error || "");
    const isInvalidGrant =
      msg.includes("invalid_grant") ||
      dataErr === "invalid_grant" ||
      (e?.code === 400 && msg.toLowerCase().includes("grant"));

    if (isInvalidGrant) {
      // Token is revoked/expired/mismatched. Clear stored tokens so UI can reconnect.
      try {
        if (userId) {
          const provider = providerFromContext(new URL(req.url));
          await prisma.calendarConnection.updateMany({
            where: { userId, provider },
            data: {
              accessToken: null,
              refreshToken: null,
            },
          });
        }
      } catch (clearErr) {
        console.error("Failed clearing calendar tokens after invalid_grant:", clearErr);
      }

      return jsonError("Google Calendar authorization expired. Please reconnect your calendar.", 401);
    }

    return jsonError(e?.message || "Failed to load events.", 500);
  }
}
