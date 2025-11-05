import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { Payment } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body: { rows: Payment[], title: string } = await req.json();
    const { rows, title } = body;

    if (!rows || !Array.isArray(rows)) {
        return NextResponse.json({ ok: false, reason: "Geçersiz veri." }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CariÖdeme';
    workbook.created = new Date();
    
    const worksheet = workbook.addWorksheet(title || 'Sayfa 1');

    // Define columns
    worksheet.columns = [
        { header: 'Talep Eden', key: 'requesterName', width: 25 },
        { header: 'Firma', key: 'companyName', width: 30 },
        { header: 'Açıklama', key: 'description', width: 40 },
        { header: 'Tutar', key: 'amount', width: 15, style: { numFmt: '#,##0.00 "TRY"' } },
        { header: 'Vade Tarihi', key: 'dueDate', width: 15, style: { numFmt: 'dd.mm.yyyy' } },
        { header: 'Fatura No', key: 'invoiceNo', width: 20 },
        { header: 'Banka', key: 'bankName', width: 25 },
        { header: 'Durum', key: 'status', width: 15 },
        { header: 'Oluşturulma Tarihi', key: 'createdAt', width: 20, style: { numFmt: 'dd.mm.yyyy ss:mm' } },
    ];
    
    // Style header row
    worksheet.getRow(1).eachCell(cell => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF16A34A' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // Add rows from data
    rows.forEach(payment => {
        worksheet.addRow({
            ...payment,
            dueDate: new Date(payment.dueDate),
            createdAt: new Date(payment.createdAt),
            status: {
                'pending': 'Beklemede',
                'approved': 'Onaylandı',
                'paid': 'Ödendi',
                'rejected': 'Reddedildi'
            }[payment.status] || payment.status
        });
    });

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="odemeler.xlsx"',
      },
    });

  } catch (error) {
    console.error("Excel generation error:", error);
    return NextResponse.json({ ok: false, reason: "xlsx generation failed" }, { status: 500 });
  }
}
