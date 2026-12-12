import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { parseDateRange } from "@/lib/date-range";
import { workbookBuffer } from "@/lib/excel";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const url = new URL(request.url);
    const { from, to } = parseDateRange(url.searchParams.get("from"), url.searchParams.get("to"));
    const lang = url.searchParams.get("lang") === "en" ? "en" : "id";
    const reports = await prisma.fillReport.findMany({
      where: { workDate: { gte: from, lte: to } },
      include: { operator: true },
      orderBy: [{ workDate: "asc" }, { shift: "asc" }, { startTime: "asc" }],
    });
    const headers =
      lang === "en"
        ? ["Date", "Start", "End", "6 m3", "1 m3", "Total cylinders", "Shift", "Notes", "Operator"]
        : ["Tanggal", "Jam mulai", "Jam berakhir", "Tabung 6 m3", "Tabung 1 m3", "Jumlah tabung", "Sif", "Keterangan", "Operator"];
    const rows = reports.map((row) => [
      row.workDate,
      row.startTime,
      row.endTime,
      row.cylinders6,
      row.cylinders1,
      row.cylinders6 + row.cylinders1,
      row.shift,
      row.notes,
      row.operator.name,
    ]);
    const bytes = await workbookBuffer(lang === "en" ? "Filling" : "Pengisian", headers, rows);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="laporan-pengisian-${from}-${to}.xlsx"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
