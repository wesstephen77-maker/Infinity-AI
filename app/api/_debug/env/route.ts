import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    PUBLIC_APP_URL: process.env.PUBLIC_APP_URL || null,
    NODE_ENV: process.env.NODE_ENV || null,
  });
}
