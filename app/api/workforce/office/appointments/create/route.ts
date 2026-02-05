import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

function jsonError(message: string, status = 500) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function requireString(v: any, name: string) {
  if (!v || typeof v !== "string" || !v.trim()) throw new Error(`Missing or invalid field: ${name}`);
  return v.trim();
}

export async function POST(req: Request) {
  
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
try {
    const body = await req.json().catch(() => ({}));
    // Contact / Lead (support both Office + Tier3 field names)
    const patientNameRaw = (body.patientName ?? body.name ?? "");
    const patientPhoneRaw = (body.patientPhone ?? body.phone ?? "");
    const patientEmailRaw = (body.patientEmail ?? body.email ?? body.attendeeEmail ?? "");

    const patientName = typeof patientNameRaw === "string" ? patientNameRaw.trim() : "";
    const patientPhone = typeof patientPhoneRaw === "string" ? patientPhoneRaw.trim() : "";

    // Calendar
    const summaryRaw = (body.summary ?? body.title ?? "");
    const summary = (typeof summaryRaw === "string" ? summaryRaw.trim() : String(summaryRaw || "").trim()) || "Appointment";

    const description = typeof body.description === "string" ? body.description : "";

    const startRaw = (body.startISO ?? body.start ?? "");
    const endRaw = (body.endISO ?? body.end ?? "");

    const startISO = requireString(startRaw, "startISO");
    const endISO = requireString(endRaw, "endISO");

    const timeZone =
      typeof body.timeZone === "string" && body.timeZone.trim() ? body.timeZone.trim() : "America/Phoenix";

    // Email is required for Office appointment lead binding; give a clear error if missing.
    const patientEmail = requireString(patientEmailRaw, "patientEmail").toLowerCase();
// 1) Upsert lead (create if missing)
    const lead = await prisma.lead.upsert({
      where: { userId_email: { userId, email: patientEmail } },
      create: {
        email: patientEmail,
        name: patientName || "",
        phone: patientPhone || null,
        source: "office-manual",
      },
      update: {
        name: patientName || undefined,
        phone: patientPhone || undefined,
      },
      select: { id: true, email: true, name: true, phone: true },
    });

    // 2) Find calendar connection (for now: most recent Google connection)
    const conn = await prisma.calendarConnection.findFirst({
      where: { provider: "google" },
      orderBy: { createdAt: "desc" },
    });

    if (!conn?.accessToken) return jsonError("Calendar not connected for this user.", 401);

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

    const event = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary,
        description: `${description}\n\nPatient: ${patientName}\nPhone: ${patientPhone}\nEmail: ${patientEmail}`.trim(),
        start: { dateTime: startISO, timeZone },
        end: { dateTime: endISO, timeZone },
      },
    });

    return NextResponse.json({
      ok: true,
      leadId: lead.id,
      calendarId,
      eventId: event.data.id,
      htmlLink: event.data.htmlLink,
    });
  } catch (e: any) {
    return jsonError(e?.message || "Failed to create appointment.", 500);
  }
}
