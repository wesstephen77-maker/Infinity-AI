import { NextResponse } from "next/server";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";

function addQueryParam(path: string, key: string, value: string) {
  if (!path) return `/?${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
  const hasQ = path.includes("?");
  const sep = hasQ ? "&" : "?";
  return `${path}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function ctxFromStatePart(raw: string | undefined): "office" | "business" {
  const v = (raw || "").toLowerCase().trim();
  return v === "business" ? "business" : "office";
}

function providerForCtx(ctx: "office" | "business") {
  return ctx === "business" ? "google-business" : "google-office";
}

function fallbackReturnTo(ctx: "office" | "business") {
  return ctx === "business" ? "/workforce/dashboard/analytics" : "/workforce/office";
}


export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state"); // userId|returnTo OR userId|returnTo|office|business

  if (!code || !stateRaw) {
    return NextResponse.json({ error: "Missing code/state" }, { status: 400 });
  }

  // Backwards compatible parsing
  const parts = String(stateRaw).split("|");
  const userId = String(parts[0] || "").trim();
  const ctx = ctxFromStatePart(parts[2]);
  const returnTo = parts[1] ? decodeURIComponent(String(parts[1])) : fallbackReturnTo(ctx);
  if (!userId) {
    return NextResponse.json({ error: "Invalid state" }, { status: 400 });
  }

  const oauth2 = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID!,
    process.env.GOOGLE_CLIENT_SECRET!,
    process.env.GOOGLE_REDIRECT_URI!
  );

  const { tokens } = await oauth2.getToken(code);

  
  const provider = providerForCtx(ctx);

  const existing = await prisma.calendarConnection.findFirst({
    where: { userId, provider },
    select: { id: true },
  });

  if (existing?.id) {
    await prisma.calendarConnection.update({
      where: { id: existing.id },
      data: {
        provider,
        accessToken: tokens.access_token ?? null,
        refreshToken: tokens.refresh_token ?? undefined, // keep existing if not returned
        tokenType: tokens.token_type ?? null,
        scope: tokens.scope ?? null,
        expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        calendarId: "primary",
      },
    });
  } else {
    await prisma.calendarConnection.create({
      data: {
        userId,
        provider,
        accessToken: tokens.access_token ?? null,
        refreshToken: tokens.refresh_token ?? null,
        tokenType: tokens.token_type ?? null,
        scope: tokens.scope ?? null,
        expiryDate: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        calendarId: "primary",
      },
    });
  }


  const appUrl = url.origin || process.env.APP_URL || "http://localhost:3000";

  // Safety: only allow internal Workforce routes
  const safeReturnTo = returnTo.startsWith("/workforce/") ? returnTo : fallbackReturnTo(ctx);
  const finalPath = addQueryParam(safeReturnTo, "calendar", "connected");

  return NextResponse.redirect(`${appUrl}${finalPath}`);
}
