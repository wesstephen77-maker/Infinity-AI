import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    // Expect: { leadId, name, email, phone?, notes? }
    // This is a stub — replace with your voice agent integration.
    console.log("CALL REQUEST =>", body);
    // Return a fake job id so the UI can show success
    const jobId = "call_" + Math.random().toString(36).slice(2);
    return Response.json({ ok: true, jobId });
  } catch (e: any) {
    console.error("POST /api/calls error", e);
    return new Response("Failed to create call job", { status: 500 });
  }
}
