import { NextRequest, NextResponse } from "next/server";
import { scoreLeadById } from "@/lib/workforce/scoreLead";

export async function POST(req: NextRequest) {
  try {
    const { leadId } = await req.json();

    if (!leadId) {
      return NextResponse.json(
        { error: "Missing leadId" },
        { status: 400 }
      );
    }

    const result = await scoreLeadById(leadId);

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error("[score-lead] Error:", error);
    return NextResponse.json(
      { error: "Failed to score lead" },
      { status: 500 }
    );
  }
}
