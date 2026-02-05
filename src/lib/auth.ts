import type { NextAuthOptions } from "next-auth";
import NextAuth from "next-auth";
import EmailProvider from "next-auth/providers/email";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { Resend } from "resend";
import { cookies } from "next/headers";

/**
 * Admin cookie helpers (kept here to avoid breaking existing imports).
 */
const COOKIE_KEY = "infinity_admin";

export async function setAdmin() {
  const jar = await cookies();
  jar.set({
    name: COOKIE_KEY,
    value: "1",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
}

export async function clearAdmin() {
  const jar = await cookies();
  jar.set({
    name: COOKIE_KEY,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}

export async function isAdmin() {
  const jar = await cookies();
  return !!jar.get(COOKIE_KEY)?.value;
}

/**
 * NextAuth config (Email magic link via Resend + Prisma adapter).
 * This is what your API routes expect when they import { authOptions } from "@/lib/auth".
 */
const resend = new Resend(process.env.RESEND_API_KEY!);

function getFromAddress() {
  // Prefer RESEND_FROM from env if present (you already have it in .env.local)
  return (
    process.env.RESEND_FROM ||
    process.env.EMAIL_FROM ||
    "Infinity AI Workforce <support@mynewinfinityai.com>"
  );
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as any,
  session: { strategy: "jwt" },

  // NextAuth uses NEXTAUTH_SECRET; keep fallback to AUTH_SECRET if you ever set it
  secret: process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET,

  providers: [
    EmailProvider({
      maxAge: 10 * 60, // 10 minutes
      async sendVerificationRequest({ identifier, url }) {
        await resend.emails.send({
          from: getFromAddress(),
          to: identifier,
          subject: "Your Infinity AI Workforce login link",
          html: `
            <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 24px; background: #020617; color: #e5e7eb;">
              <h1 style="font-size: 20px; margin: 0 0 12px; color: #e0f2fe;">Sign in to Infinity AI Workforce</h1>
              <p style="margin: 0 0 12px;">Click the button below to access your Workforce dashboard.</p>
              <a href="${url}" style="display:inline-block;padding:10px 18px;background:linear-gradient(to right,#22d3ee,#0ea5e9,#3b82f6);color:#020617;border-radius:999px;text-decoration:none;font-weight:600;font-size:14px;">
                Open my Workforce dashboard
              </a>
              <p style="margin-top: 24px; font-size: 12px; color: #9ca3af;">If you didn’t request this email, you can safely ignore it.</p>
            </div>
          `,
          text: `Sign in to Infinity AI Workforce: ${url}`,
        });
      },
    }),
  ],

  pages: { signIn: "/login" },

  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) (token as any).uid = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session?.user && (token as any)?.uid) (session.user as any).id = (token as any).uid;
      return session;
    },
    async redirect({ url, baseUrl }) {
      try {
        if (url.startsWith("http")) {
          const u = new URL(url);
          if (u.origin === baseUrl) return url;
        }
        if (url.startsWith("/")) return `${baseUrl}${url}`;
      } catch {}
      return `${baseUrl}/workforce/dashboard`;
    },
  },

  debug: process.env.NODE_ENV === "development",
};

// (Optional) export a handler for anyone who wants to mount NextAuth directly from this module.
export const nextAuthHandler = NextAuth(authOptions);
