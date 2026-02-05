import { NextResponse } from "next/server";
import { getActiveWorkforceProfile } from "@/lib/workforceProfile";
import { prisma } from "@/lib/prisma"; // 🔹 NEW
import { scoreLeadById } from "@/lib/workforce/scoreLead"; // 🔹 NEW
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST(req: Request) {
  
    // 🔐 Tenant guard
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id ? String((session?.user as any).id).trim() : "";
    if (!userId) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
try {
    const body = await req.json().catch(() => ({} as any));

    const transcript: string = (body as any)?.transcript ?? "";

    // --- CallTranscript logging (canonical) ---
    // We log any provided transcript into Prisma CallTranscript so Tier 1/Tier 2 Call Logs work.
    try {
      const leadIdForLog =
        String((body as any)?.leadId || (body as any)?.lead?.id || "").trim();

      const phoneForLogRaw =
        String((body as any)?.phone || (body as any)?.from || (body as any)?.caller || "").trim();

      const phoneForLog = phoneForLogRaw ? phoneForLogRaw.replace(/\D/g, "") : null;

      if (leadIdForLog && transcript && transcript.trim().length > 0) {
        await prisma.callTranscript.create({
          data: {
            leadId: leadIdForLog,
            direction: "inbound",
            phone: phoneForLog,
            text: transcript.trim(),
          },
        });
      }
    } catch (e) {
      console.error("[workforce/voice] CallTranscript log failed:", e);
    }
    // --- end CallTranscript logging ---


    // Optional lead info from the call pipeline (if available)
    const callerName: string | undefined = (body as any)?.name;
    const callerEmail: string | undefined = (body as any)?.email;
    const callerPhone: string | undefined = (body as any)?.phone;
    const source: string | undefined =
      (body as any)?.source || "workforce-voice";

    // 🔹 Load active Workforce profile (existing behavior)
    const profile = await getActiveWorkforceProfile();

    const businessName = profile?.businessName || "Infinity AI Workforce";
    const industry = profile?.industry || "general business";
    const hoursOfOperation =
      profile?.hoursOfOperation ||
      "We’re generally available during standard business hours.";
    const callsPerDay = profile?.callsPerDay ?? 10;
    const leadDestination = profile?.leadDestination || "email";
    const aiVoice = profile?.aiVoice || "Confident Male";
    const aiPersonality =
      profile?.aiPersonality ||
      "Friendly and conversational, but professional. Has energy.";
    const about =
      profile?.about?.trim() ||
      "This business has not provided a detailed overview yet.";

    // 🔹 NEW: If we have an email, upsert a Lead + log transcript + score it
    let leadId: string | null = null;
    let scoring: any = null;

    if (callerEmail) {
      try {
        const lead = await prisma.lead.upsert({
          where: { userId_email: { userId, email: callerEmail } },
          update: {
            name: callerName ?? undefined,
            phone: callerPhone ?? undefined,
            source,
            transcript: transcript || undefined,
            message: transcript || undefined,
            lastContactAt: new Date(),
            lastContactType: "call",
          },
          create: {
            email: callerEmail,
            name: callerName ?? "",
            phone: callerPhone ?? undefined,
            source,
            transcript: transcript || undefined,
            message: transcript || undefined,
            lastContactAt: new Date(),
            lastContactType: "call",
          },
        });

        leadId = lead.id;

        // Call AI scoring brain (voice + email context)
        try {
          scoring = await scoreLeadById(lead.id);
        } catch (scoreErr) {
          console.error(
            "[workforce/voice] Failed to score lead after call:",
            scoreErr
          );
        }
      } catch (leadErr) {
        console.error(
          "[workforce/voice] Failed to upsert lead from call:",
          leadErr
        );
      }
    } else {
      // No email supplied – we still return profile + transcript as before
      console.warn(
        "[workforce/voice] No caller email provided; skipping Lead + scoring."
      );
    }

    return NextResponse.json({
      ok: true,
      receivedTranscript: transcript,
      profileUsed: {
        businessName,
        industry,
        hoursOfOperation,
        callsPerDay,
        leadDestination,
        aiVoice,
        aiPersonality,
        about,
      },
      // 🔹 NEW (non-breaking extras)
      leadId,
      scoring,
    });
  } catch (error) {
    console.error("Error in /api/workforce/voice:", error);
    return NextResponse.json(
      { error: "Internal server error in Workforce voice route." },
      { status: 500 }
    );
  }
}
