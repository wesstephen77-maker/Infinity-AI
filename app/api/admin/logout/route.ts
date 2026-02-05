import { NextResponse } from "next/server";
export async function POST(){
  return NextResponse.json({ ok:true }, { headers:{ "Set-Cookie": "ia_admin=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax"} });
}
