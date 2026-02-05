import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      email,
      businessName,
      industry,
      companyPhone,
      companyEmail,
      hoursOfOperation,
      callsPerDay,
      leadDestination,
      aiVoice,
      aiPersonality,
      about, // 
    } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const callsPerDayInt =
      callsPerDay !== undefined && callsPerDay !== null && callsPerDay !== ""
        ? parseInt(callsPerDay, 10)
        : null;

    const profile = await prisma.workforceProfile.upsert({
      where: { userEmail: email },
      update: {
        businessName,
        industry,
        companyPhone,
        companyEmail,
        hoursOfOperation,
        callsPerDay: isNaN(callsPerDayInt as number) ? null : callsPerDayInt,
        leadDestination,
        aiVoice,
        aiPersonality,
        about, // 
      },
      create: {
        userEmail: email,
        businessName,
        industry,
        companyPhone,
        companyEmail,
        hoursOfOperation,
        callsPerDay: isNaN(callsPerDayInt as number) ? null : callsPerDayInt,
        leadDestination,
        aiVoice,
        aiPersonality,
        about, // 
      },
    });

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error("Error in /api/workforce/onboarding:", error);
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 }
    );
  }
}
