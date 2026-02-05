import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

function firstNonEmpty(...vals: any[]): string {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function normalizeDateTimeMaybe(dt: any, timeZone?: string): string {
  // Accept:
  // - "YYYY-MM-DDTHH:MM" (datetime-local) -> add seconds
  // - "YYYY-MM-DDTHH:MM:SS" -> keep
  // - full ISO / RFC3339 (with Z or offset) -> keep
  // - Date -> toISOString
  if (!dt) return "";
  if (dt instanceof Date) return dt.toISOString();
  if (typeof dt !== "string") return "";
  let x = dt.trim();
  if (!x) return "";

  // datetime-local (no seconds)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x)) {
    x = x + ":00";
  }

  // If still no timezone suffix (Z or ±HH:MM), append a safe offset for America/Phoenix
  const hasTz = /(?:Z|[\+\-]\d{2}:\d{2})$/.test(x);
  if (!hasTz) {
    const tz = (timeZone || "").trim();
    if (tz === "America/Phoenix") {
      x = x + "-07:00";
    }
  }

  return x;
}

function looksLikeAllDay(dateStr: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}


function providerFromContext(url: URL) {
  const raw = (url.searchParams.get("context") || "").toLowerCase().trim();
  return raw === "business" ? "google-business" : "google-office";
}


function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function requireString(v: any, name: string) {
  if (!v || typeof v !== "string" || !v.trim()) {
    throw new Error(`Missing or invalid field: ${name}`);
  }
  return v.trim();
}
export async function POST(req: Request) {
  const url = new URL(req.url);
  const provider = providerFromContext(url);

  try {
    const session = await getServerSession(authOptions);
    const userId = (session as any)?.user?.id as string | undefined;

    if (!userId) {
      return jsonError("Not authenticated.", 401);
    }

    const body = await req.json().catch(() => ({}));

    
  // --- Inject contact meta into Google Calendar event description ---
  // Tier 2/Tier 3 dashboards parse:
  //   Name: ...
  //   Phone: ...
  //   Email: ...
  // from the event description. So we always embed it here at creation time.
  try {
    const bodyAny: any = body as any;

    const patientName =
      (bodyAny.patientName ?? bodyAny.attendeeName ?? bodyAny.name ?? "").toString().trim();
    const patientPhone =
      (bodyAny.patientPhone ?? bodyAny.attendeePhone ?? bodyAny.phone ?? "").toString().trim();
    const patientEmail =
      (bodyAny.patientEmail ?? bodyAny.attendeeEmail ?? bodyAny.email ?? "").toString().trim();

    const baseTitle =
      (bodyAny.title ?? bodyAny.reason ?? "Appointment").toString().trim() || "Appointment";
    const baseDesc = (bodyAny.description ?? "").toString();

    // Only modify description for real calendar events (start+end exist)
    const hasTime = !!(bodyAny.start && bodyAny.end);

    if (hasTime) {
      const visible: string[] = [];
      if (patientName) visible.push(`Name: ${patientName}`);
      if (patientPhone) visible.push(`Phone: ${patientPhone}`);
      if (patientEmail) visible.push(`Email: ${patientEmail}`);

      const notes = (baseDesc || "").toString().trim();
      if (notes) visible.push(`Notes: ${notes}`);

      const meta = [
        "---- INFINITY_APPT_META ----",
        JSON.stringify(
          {
            patientName: patientName || null,
            patientPhone: patientPhone || null,
            patientEmail: patientEmail || null,
            title: baseTitle || null,
          },
          null,
          2
        ),
        "---- /INFINITY_APPT_META ----",
      ].join("\n");

      // Put visible lines first (what the UI reads), meta block last (what we strip later)
      bodyAny.description = [visible.join("\n"), meta].filter(Boolean).join("\n\n").trim();
      // Keep title as-is, but ensure it's not empty
      bodyAny.title = baseTitle;
    }
  } catch (e) {
    // If anything goes wrong, don't block appointment creation
    console.error("Failed to inject appointment meta:", e);
  }
// normalized vars for lead upsert (safe across payload shapes)
    const __officeLeadVars = (() => {
      const bodyAny: any = typeof body !== 'undefined' ? body : {};
      const name = (bodyAny.patientName ?? bodyAny.name ?? '').toString().trim();
      const phone = (bodyAny.patientPhone ?? bodyAny.phone ?? '').toString().trim();
      const emailRaw = bodyAny.patientEmail ?? bodyAny.email ?? null;
      const email = emailRaw ? emailRaw.toString().trim() : null;
      const reason = (bodyAny.reason ?? bodyAny.title ?? '').toString().trim();
      const description = (bodyAny.description ?? bodyAny.notes ?? '').toString().trim();
      // Fallback: if fields weren’t sent separately, parse from description text
      let name2 = name;
      let phone2 = phone;
      let email2 = email;

      const descText = (bodyAny.description ?? bodyAny.notes ?? "").toString();

      const mName = descText.match(/\bPatient\s*:\s*([^\n\r]+)/i);
      const mPhone = descText.match(/\bPhone\s*:\s*([0-9\-\+\(\)\s]{7,})/i);
      const mEmail = descText.match(/\bEmail\s*:\s*([^\s\n\r]+)/i);

      if (!name2 && mName) name2 = String(mName[1] || "").trim();
      if (!phone2 && mPhone) phone2 = String(mPhone[1] || "").replace(/[^0-9]/g, "").trim();
      if (!email2 && mEmail) email2 = String(mEmail[1] || "").trim();

      return { name: name2, phone: phone2, email: email2, reason, description };
    })();

    // ---- INFINITY_APPT_META (stored inside Google event description for lookup/search/actions)
    const __meta = (() => {
      try {
        const { name, phone, email, reason } = __officeLeadVars || ({} as any);
        const lines = [
          "---- INFINITY_APPT_META ----",
          `patientName=${(name || "").toString().trim()}`,
          `patientPhone=${(phone || "").toString().trim()}`,
          `patientEmail=${(email || "").toString().trim()}`,
          `reason=${(reason || "").toString().trim()}`,
          "---- /INFINITY_APPT_META ----",
        ];
        return lines.join("\n");
      } catch {
        return "";
      }
    })();


    const summaryRaw = (typeof body.summary === "string" && body.summary.trim())
      ? body.summary
      : (typeof body.title === "string" ? body.title : "");
    const summary = requireString(summaryRaw, "summary");
    const description = typeof body.description === "string" ? body.description : "";

    const descriptionWithMeta = (description || "").trim()
      ? (description + "\n\n" + (__meta || ""))
      : (__meta || "");
    const startRaw =
      body.start?.dateTime ??
      body.start?.date ??
      body.startDateTime ??
      body.startISO ??
      body.start ??
      body.apptStart ??
      body.apptStartAt ??
      body.startAt ??
      body.whenStart ??
      body.start_time ??
      body.startTime ??
      ""; 
    const endRaw =
      body.end?.dateTime ??
      body.end?.date ??
      body.endDateTime ??
      body.endISO ??
      body.end ??
      body.apptEnd ??
      body.apptEndAt ??
      body.endAt ??
      body.whenEnd ??
      body.end_time ??
      body.endTime ??
      ""; 
    const startISO = requireString(startRaw, "startISO");
    const endISO = requireString(endRaw, "endISO");
    const timeZone =
      typeof body.timeZone === "string" && body.timeZone.trim()
        ? body.timeZone.trim()
        : "America/Phoenix";

    const attendees =
      Array.isArray(body.attendees) ? body.attendees.filter((x: any) => typeof x === "string") : [];

    const conn = await prisma.calendarConnection.findFirst({ where: { userId, provider } });

    if (!conn?.accessToken) {
      return jsonError("Calendar not connected for this user.", 401);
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



    // ---- Appointment payload normalization (Tier 2 Office + Tier 3 Business) ----
    const apptBody: any = body as any;

    const apptSummary = firstNonEmpty(
      apptBody.summary,
      apptBody.title,
      apptBody.appointmentTitle,
      apptBody.eventTitle,
      apptBody.reason,
      apptBody.patientName,
      apptBody.name,
      apptBody.customerName,
      apptBody.clientName,
      apptBody.leadName,
      apptBody.name ? `Appointment: ${apptBody.name}` : "",
      apptBody.patientName ? `Appointment: ${apptBody.patientName}` : ""
    ) || "Appointment";
const apptDescription = firstNonEmpty(
      apptBody.description,
      apptBody.apptDescription,
      apptBody.notes,
      apptBody.details,
      apptBody.appointmentDescription,
      apptBody.eventDescription,
      ""
    );const apptStartRaw =
      apptBody.start?.dateTime ??
      apptBody.start?.date ??
      apptBody.startDateTime ??
      apptBody.startISO ??
      apptBody.start ??
      apptBody.apptStart ??
      apptBody.apptStartAt ??
      apptBody.startAt ??
      apptBody.whenStart ??
      apptBody.start_time ??
      apptBody.startTime ??
      ""; 
    const apptEndRaw =
      apptBody.end?.dateTime ??
      apptBody.end?.date ??
      apptBody.endDateTime ??
      apptBody.endISO ??
      apptBody.end ??
      apptBody.apptEnd ??
      apptBody.apptEndAt ??
      apptBody.endAt ??
      apptBody.whenEnd ??
      apptBody.end_time ??
      apptBody.endTime ??
      ""; 
    const apptTimeZone = firstNonEmpty(
      apptBody.apptTimeZone,
      apptBody.timezone,
      apptBody.tz,
      apptBody.start?.apptTimeZone,
      apptBody.end?.apptTimeZone,
      "America/Phoenix"
    );

    const apptStartDT = normalizeDateTimeMaybe(apptStartRaw, apptTimeZone);
    const apptEndDT = normalizeDateTimeMaybe(apptEndRaw, apptTimeZone);

    
    const apptEndForGoogle = (() => {
      try {
        const a = new Date(apptStartDT);
        const b = new Date(apptEndDT);
        if (!isNaN(a.getTime()) && !isNaN(b.getTime()) && b.getTime() <= a.getTime()) {
          return new Date(a.getTime() + 30 * 60 * 1000).toISOString();
        }
      } catch {}
      return apptEndDT;
    })();
if (!apptStartDT) return jsonError("Missing required field: start/startDateTime", 400);
    if (!apptEndDT) return jsonError("Missing required field: end/endDateTime", 400);

    // Create the Google Calendar event (single canonical path)
    const event = await calendar.events.insert(({
      calendarId: calendarId,
      requestBody: {
        summary: apptSummary,
        description: apptDescription,
        start: { dateTime: apptStartDT, apptTimeZone },
        end: { dateTime: apptEndForGoogle, timeZone: apptTimeZone },
      },
    }) as any);
// STEP 1: Bind/merge a Lead so SMS / AI Call / Email can be tested immediately
    // CRITICAL: Never use phone-based synthetic emails derived from phone numbers (causes duplicates later).
    try {
      const { name, phone, email, reason, description } = __officeLeadVars || ({} as any);

      const rawEmail = String(email || "").trim().toLowerCase();
      const hasRealEmail = !!rawEmail && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rawEmail);

      const digits = String(phone || "").replace(/\D/g, "");
      let phone10 = digits;
      if (phone10.length === 11 && phone10.startsWith("1")) phone10 = phone10.slice(1);
      if (phone10.length > 10) phone10 = phone10.slice(-10);
      if (phone10.length < 10) phone10 = "";

      const msg = String((reason || description || "Appointment scheduled") || "").trim();

      const isSynthetic = (e: string) => {
        const x = String(e || "").trim().toLowerCase();
        return (
          x.endsWith("@infinityai.local") ||
          x.startsWith("office-") ||
          x.startsWith("call-") ||
          x.startsWith("unknown-")
        );
      };

      if (phone10 || hasRealEmail) {
        // PHONE-FIRST: if we have a phone and an existing synthetic lead, upgrade it when a real email arrives.
        if (phone10 && hasRealEmail) {
          const existingByPhone = await prisma.lead
            .findFirst({
              where: {
                OR: [{ phone: { contains: phone10 } }, { phone: { endsWith: phone10 } }],
              },
              select: { id: true, email: true, name: true, source: true },
            })
            .catch(() => null);

          if (existingByPhone?.id && isSynthetic(existingByPhone.email || "")) {
            try {
              const upgraded = await prisma.lead.update({
                where: { id: existingByPhone.id },
                data: {
                  name: name || existingByPhone.name || "Appointment Lead",
                  phone: phone10,
                  email: rawEmail,
                  source: "appointment",
                  message: msg || undefined,
                },
              });

              // done — prevent falling through to upsert
              // (returning isn't possible here; just guard with else)
            } catch (e: any) {
        // (removed misplaced injected google logger block)
        // (removed misplaced google error logger)
              // If email already exists on another lead, bind that email-lead to this phone instead.
              const existingByEmail = await prisma.lead.findFirst({ where: { userId, email: rawEmail } }).catch(() => null);
              if (existingByEmail?.id) {
                await prisma.lead.update({
                  where: { id: existingByEmail.id },
                  data: {
                    name: name || existingByEmail.name,
                    phone: phone10,
                    source: existingByEmail.source || "appointment",
                    message: msg || undefined,
                  },
                });
              }
            }

            // In either case above, we're done.
            // Don't proceed to upsert/create below.
            return;
          }
        }

        const safeName =
          String(name || "").trim() ||
          (hasRealEmail ? rawEmail.split("@")[0] : "") ||
          "Appointment Lead";

        if (hasRealEmail) {
          await prisma.lead.upsert({
            where: { userId_email: { userId, email: rawEmail } },
            update: {
              name: safeName || undefined,
              phone: phone10 || undefined,
              source: "appointment",
              message: msg || undefined,
            },
            create: {
              
              userId,
name: safeName,
              email: rawEmail,
              phone: phone10 || null,
              source: "appointment",
              message: msg || null,
            },
          });
        } else {
          // Phone-only: create a UUID placeholder email (NOT phone-based)
          const placeholderEmail = `unknown-${randomUUID()}@infinityai.local`;
          await prisma.lead.create({
            data: {
              name: safeName,
              email: placeholderEmail,
              phone: phone10 || null,
              source: "appointment",
              message: msg || null,
            },
          });
        }
      }
    } catch (e) {
      // Don't fail appointment creation if lead binding has an issue
      console.error("Lead bind/merge failed:", e);
    }


    return NextResponse.json({
      ok: true,
      calendarId,
      eventId: event?.data?.id ?? null,
      htmlLink: event?.data?.htmlLink ?? null,
    });
  } catch (e: any) {
    console.error("POST /api/workforce/calendar/events/create failed:", e);

    // Try to surface Google API error body if present (super useful)
    try {
      const data = (e as any)?.response?.data;
      if (data) console.error("Google Calendar create error details:", data);
    } catch {}

    const httpStatus =
      Number((e as any)?.response?.status || 0) ||
      Number((e as any)?.code || 0) ||
      500;

    // If Google says 400, surface it as 400 (Bad Request) instead of generic 500
    if (httpStatus === 400) {
      const details = (e as any)?.response?.data || null;
      return NextResponse.json(
        { ok: false, error: "Bad request to Google Calendar (see server logs for details).", details },
        { status: 400 }
      );
    }


    return jsonError(e?.message || "Failed to create calendar event.", 500);
  }
}
