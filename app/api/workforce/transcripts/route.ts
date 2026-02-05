import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const leadId = url.searchParams.get("leadId");

    if (!leadId) {
      return NextResponse.json(
        { error: "leadId query parameter is required." },
        { status: 400 }
      );
    }

    console.log(
      "[workforce/transcripts] Transcript requested for leadId:",
      leadId
    );

    // Grab the most recent transcript for this lead (inbound or outbound)
    const record = await prisma.callTranscript.findFirst({
      where: { leadId },
      orderBy: { createdAt: "desc" },
    });

    const transcript =
      record?.text ||
      "No transcript found yet for this lead. Once your AI calls log transcripts into CallTranscript, they will appear here.";

    return NextResponse.json({ transcript });
  } catch (err: any) {
    console.error("[workforce/transcripts] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load transcript." },
      { status: 500 }
    );
  }
}
