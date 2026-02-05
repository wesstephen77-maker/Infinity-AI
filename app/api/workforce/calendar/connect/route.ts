import { NextResponse } from "next/server";
import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";

function getCalendarContextFromUrl(url: URL) {
  const raw = (url.searchParams.get("context") || "").toLowerCase().trim();
  return raw === "business" ? "business" : "office";
}

function providerForContext(ctx: "office" | "business") {
  return ctx === "business" ? "google-business" : "google-office";
}


export async function GET(req: Request) {

  const url = new URL(req.url);
  const ctx = getCalendarContextFromUrl(url);
  const session = await getServerSession(authOptions);

  const email = (session as any)?.user?.email as string | undefined;
  let userId = (session as any)?.user?.id as string | undefined;

  if (!userId && email) {
    const u = await prisma.user.findUnique({ where: { email } });
    userId = u?.id;
  }

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Optional return target (Tier 2 / Tier 3 can pass this)
  const urlObj = new URL(req.url);
  const rawReturnTo = (urlObj.searchParams.get("returnTo") || "").trim();

  // Safety: only allow internal Workforce routes
  const returnTo =
    rawReturnTo.startsWith("/workforce/")
      ? rawReturnTo
      : "/workforce/office";

  const oauth2 = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID!,
    process.env.GOOGLE_CLIENT_SECRET!,
    process.env.GOOGLE_REDIRECT_URI!
  );

  // Encode userId + returnTo in state (backwards compatible with old state=userId)
  const state = `${userId}|${encodeURIComponent(returnTo)}|${ctx}`;

  const authUrl = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/calendar",
      "https://www.googleapis.com/auth/calendar.events",
    ],
    state,
  });

  return NextResponse.redirect(authUrl);
}
