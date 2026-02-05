import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

// PATCH: Update a single Workforce lead by ID
export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { error: "Lead ID is required in the URL." },
        { status: 400 }
      );
    }

    const body = await req.json();

    const {
      name,
      email,
      phone,
      source,
      createdAt,
    } = body as {
      name?: string | null;
      email?: string | null;
      phone?: string | null;
      source?: string | null;
      createdAt?: string | null;
    };

    const data: any = {};

    if (typeof name !== "undefined") data.name = name;
    if (typeof email !== "undefined") data.email = email;
    if (typeof phone !== "undefined") data.phone = phone;
    if (typeof source !== "undefined") data.source = source;
    if (typeof createdAt !== "undefined" && createdAt) {
      const d = new Date(createdAt);
      if (!Number.isNaN(d.getTime())) {
        data.createdAt = d;
      }
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No fields provided to update." },
        { status: 400 }
      );
    }

    const updated = await prisma.lead.update({
      where: { id },
      data,
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (err: any) {
    console.error("Workforce lead update error:", err);
    return NextResponse.json(
      {
        error:
          err?.message ||
          "Failed to update Workforce lead (see server logs for details).",
      },
      { status: 500 }
    );
  }
}

// DELETE: Remove a single Workforce lead by ID
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { error: "Lead ID is required in the URL." },
        { status: 400 }
      );
    }

    await prisma.lead.delete({
      where: { id },
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err: any) {
    console.error("Workforce lead delete error:", err);

    // Optional: handle "record not found" more nicely
    if (err?.code === "P2025") {
      return NextResponse.json(
        { error: "Lead not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error:
          err?.message ||
          "Failed to delete Workforce lead (see server logs for details).",
      },
      { status: 500 }
    );
  }
}
