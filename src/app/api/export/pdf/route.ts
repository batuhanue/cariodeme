import { NextRequest, NextResponse } from "next/server";
// import pdf-lib or @react-pdf/renderer here and build from JSON payload.

export async function POST(req: NextRequest) {
  const body = await req.json(); // {rows:[...], title:string}
  // TODO: build PDF buffer with pdf-lib; for now return 501
  return NextResponse.json({ ok:false, reason:"pdf generation not implemented" }, { status: 501 });
}
