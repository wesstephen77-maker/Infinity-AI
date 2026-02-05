import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const leadId = searchParams.get("leadId");

    if (!leadId) {
      return NextResponse.json(
        { error: "leadId is required." },
        { status: 400 }
      );
    }

    // 🔍 For now this is a stub. We just log and return placeholder text.
    // Later we can:
    //  - Look up call transcripts by leadId in Prisma
    //  - Merge multiple call segments into one transcript
    //  - Return them as structured objects
    console.log("[workforce/transcript] Transcript requested for lead:", leadId);

    const transcript = [
      `Transcript viewer is wired but still using a placeholder backend.`,
      "",
      `Lead ID: ${leadId}`,
      "",
      `Once we connect this route to your real call transcript storage,`,
      `this modal will show the full AI call transcript here.`
    ].join("\n");

    return NextResponse.json({ transcript }, { status: 200 });
  } catch (err: any) {
    console.error("[workforce/transcript] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load transcript." },
      { status: 500 }
    );
  }
}
