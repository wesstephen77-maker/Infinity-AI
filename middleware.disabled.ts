import { NextResponse } from "next/server";
export const config = { matcher: ["/admin/:path*"] };
export default function middleware(req: Request) {
  const url = new URL(req.url);
  const cookieHeader = req.headers.get("cookie") || "";
  const hasCookie = /ia_admin=1/.test(cookieHeader);
  if (url.pathname.startsWith("/admin/login")) return NextResponse.next();
  if (!hasCookie) {
    const loginUrl = new URL("/admin/login", url.origin);
    loginUrl.searchParams.set("redirect", url.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}
