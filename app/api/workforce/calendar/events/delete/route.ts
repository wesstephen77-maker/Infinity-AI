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

export async function POST(req: Request) {
  const url = new URL(req.url);
  const provider = providerFromContext(url);

  try {
    const session = await getServerSession(authOptions);
    const userId = (session as any)?.user?.id as string | undefined;
    if (!userId) return jsonError("Not authenticated.", 401);

    const body = await req.json().catch(() => ({}));
    const eventId =
      typeof (body as any).eventId === "string" ? String((body as any).eventId).trim() : "";
    if (!eventId) return jsonError("Missing eventId.", 400);

    const conn = await prisma.calendarConnection.findFirst({ where: { userId, provider } });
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

    await calendar.events.delete({ calendarId, eventId });

    return NextResponse.json({ ok: true, eventId });
  } catch (e: any) {
    console.error("Cancel appointment failed:", e);
    return jsonError(e?.message || "Failed to cancel appointment.", 500);
  }
}
