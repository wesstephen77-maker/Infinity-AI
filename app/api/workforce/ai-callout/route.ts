import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

type Body = {
  leadId?: string | null;
  name?: string | null;
  phone?: string | null;
  intent?: string | null;
  notes?: string | null;
  threadId?: string | null;
  script?: string | null;
};

function requireUserId(session: any) {
  const userId = (session as any)?.user?.id ? String((session as any).user.id) : "";
  return userId.trim() || null;
}

function normalizePhone(input: string) {
  const trimmed = input.trim();
  if (trimmed.startsWith("+")) {
    return "+" + trimmed.slice(1).replace(/[^\d]/g, "");
  }
  return trimmed.replace(/[^\d]/g, "");
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = requireUserId(session);
  if (!userId) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Body;

    const outboundUrl = process.env.WORKFORCE_OUTBOUND_CALL_URL;
    if (!outboundUrl) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "WORKFORCE_OUTBOUND_CALL_URL is not set. Add it to .env and point it at your existing outbound call endpoint.",
        },
        { status: 501 }
      );
    }

    let leadId = body.leadId ? String(body.leadId) : "";
    let name = body.name ? String(body.name) : "";
    let phoneRaw = body.phone ? String(body.phone) : "";

    // If leadId provided, verify ownership + canonicalize name/phone from DB
    if (leadId) {
      const lead = await prisma.lead.findFirst({
        where: { id: leadId, userId },
        select: { id: true, name: true, phone: true },
      });

      if (!lead) {
        return NextResponse.json({ ok: false, error: "Lead not found" }, { status: 404 });
      }

      name = lead.name ? String(lead.name) : name;
      phoneRaw = lead.phone ? String(lead.phone) : phoneRaw;
    }

    if (!phoneRaw.trim()) {
      return NextResponse.json({ ok: false, error: "Missing phone" }, { status: 400 });
    }

    const phone = normalizePhone(phoneRaw);

    const noteParts: string[] = [];
    const notesRaw = typeof body.notes === "string" ? body.notes : "";
    const scriptRaw = (body as any)?.script ? String((body as any).script) : "";
    if (notesRaw.trim()) noteParts.push(notesRaw.trim());
    if (scriptRaw.trim()) noteParts.push("Script:\n" + scriptRaw.trim());
    const note = noteParts.filter(Boolean).join("\n\n").trim() || null;

    const payload = {
      leadId: leadId || null,
      name: name || null,
      phone,
      email: null,
      source: "AI Office Dashboard",
      note,
    };

    const res = await fetch(outboundUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: data?.error || `Outbound call failed (${res.status})`, details: data },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, result: data });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "Unknown error starting callout" },
      { status: 500 }
    );
  }
}
