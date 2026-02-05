import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";

export async function GET() {
  try {
    const current = await getActiveWorkforceProfile();

    if (!current?.id) {
      return NextResponse.json(
        { error: "No active Workforce profile found." },
        { status: 404 }
      );
    }

    const out: any = {
      ...current,
      phone: (current as any).companyPhone ?? (current as any).phone ?? null,
    };

    return NextResponse.json(out, { status: 200 });
  } catch (err: any) {
    console.error("Workforce profile read error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load Workforce profile." },
      { status: 500 }
    );
  }
}


export async function PATCH(req: NextRequest) {
  try {
    // Use the same helper your dashboard uses to find the active profile
    const current = await getActiveWorkforceProfile();

    if (!current?.id) {
      return NextResponse.json(
        { error: "No active Workforce profile found." },
        { status: 404 }
      );
    }

    const body = await req.json();

    const {
      businessName,
      industry,
      phone,         // may come from the client as "phone"
      companyPhone,  // or may come as "companyPhone"
      companyEmail,
      hoursOfOperation,
      callsPerDay,
      leadDestination,
      aiVoice,
      aiPersonality,
      aiEnabled,
      about,
    } = body as {
      businessName?: string | null;
      industry?: string | null;
      phone?: string | null;
      companyPhone?: string | null;
      companyEmail?: string | null;
      hoursOfOperation?: string | null;
      callsPerDay?: number | string | null;
      leadDestination?: string | null;
      aiVoice?: string | null;
      aiPersonality?: string | null;
      aiEnabled?: boolean;
      about?: string | null;
    };

    const data: any = {};

    // Simple nullable string fields
    if (typeof businessName !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (businessName === null) {
        data.businessName = null;
      } else if (typeof businessName === "string") {
        const t = businessName.trim();
        if (t.length > 0) data.businessName = t;
        // else: do nothing (don't wipe)
      }
    }
    if (typeof industry !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (industry === null) {
        data.industry = null;
      } else if (typeof industry === "string") {
        const t = industry.trim();
        if (t.length > 0) data.industry = t;
        // else: do nothing (don't wipe)
      }
    }

    // 🔹 Phone handling – accept either "phone" or "companyPhone" from the client
    const incomingPhone = typeof phone !== "undefined" ? phone : companyPhone;
    if (typeof incomingPhone !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (incomingPhone === null) {
        data.companyPhone = null;
      } else if (typeof incomingPhone === "string") {
        const t = incomingPhone.trim();
        if (t.length > 0) data.companyPhone = t;
        // else: do nothing (don't wipe)
      }
    }

    if (typeof companyEmail !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (companyEmail === null) {
        data.companyEmail = null;
      } else if (typeof companyEmail === "string") {
        const t = companyEmail.trim();
        if (t.length > 0) data.companyEmail = t;
        // else: do nothing (don't wipe)
      }
    }
    if (typeof hoursOfOperation !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (hoursOfOperation === null) {
        data.hoursOfOperation = null;
      } else if (typeof hoursOfOperation === "string") {
        const t = hoursOfOperation.trim();
        if (t.length > 0) data.hoursOfOperation = t;
        // else: do nothing (don't wipe)
      }
    }
    if (typeof leadDestination !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (leadDestination === null) {
        data.leadDestination = null;
      } else if (typeof leadDestination === "string") {
        const t = leadDestination.trim();
        if (t.length > 0) data.leadDestination = t;
        // else: do nothing (don't wipe)
      }
    }
    if (typeof aiVoice !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (aiVoice === null) {
        data.aiVoice = null;
      } else if (typeof aiVoice === "string") {
        const t = aiVoice.trim();
        if (t.length > 0) data.aiVoice = t;
        // else: do nothing (don't wipe)
      }
    }
    if (typeof aiPersonality !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings, only clear when explicitly null
      if (aiPersonality === null) {
        data.aiPersonality = null;
      } else if (typeof aiPersonality === "string") {
        const t = aiPersonality.trim();
        if (t.length > 0) data.aiPersonality = t;
        // else: do nothing (don't wipe)
      }
    }
    if (typeof about !== "undefined") {
      // 🔒 Wipe-proof: ignore empty strings (common from forms), only clear when explicitly null
      if (about === null) {
        data.about = null;
      } else if (typeof about === "string") {
        const t = about.trim();
        if (t.length > 0) data.about = t;
        // else: do nothing (don't wipe)
      }
    }

    // 🔹 Coerce callsPerDay to a number if it comes as a string
    if (typeof callsPerDay !== "undefined" && callsPerDay !== null) {
      const n =
        typeof callsPerDay === "string"
          ? parseInt(callsPerDay, 10)
          : callsPerDay;
      if (!Number.isNaN(n as number)) {
        data.callsPerDay = n;
      }
    }

    // 🔹 AI enabled flag
    if (typeof aiEnabled !== "undefined") {
      data.aiEnabled = !!aiEnabled;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No fields provided to update." },
        { status: 400 }
      );
    }

    const updated = await prisma.workforceProfile.update({
      where: { id: current.id },
      data,
    });

    // Ensure clients always receive phone in a consistent field.
    // We store phone as companyPhone in WorkforceProfile, but many UIs read profile.phone.
    const updatedOut: any = {
      ...updated,
      phone: (updated as any).companyPhone ?? (updated as any).phone ?? null,
    };

    return NextResponse.json(updatedOut, { status: 200 });
  } catch (err: any) {
    console.error("Workforce profile update error:", err);
    return NextResponse.json(
      {
        error:
          err?.message ||
          "Failed to update Workforce profile (see server logs for details).",
      },
      { status: 500 }
    );
  }
}
