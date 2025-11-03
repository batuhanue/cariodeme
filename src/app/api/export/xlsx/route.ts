import { NextRequest, NextResponse } from "next/server";
// import ExcelJS from "exceljs";

export async function POST(req: NextRequest) {
  const body = await req.json(); // {rows:[...]}
  // TODO: generate workbook and return as application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
  return NextResponse.json({ ok:false, reason:"xlsx generation not implemented" }, { status: 501 });
}
