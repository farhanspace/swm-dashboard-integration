import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { parseDateRange } from "@/lib/date-range";
import { workbookBuffer } from "@/lib/excel";
import { HP180_KITS, kitAt, serviceMark, serviceStatus } from "@/lib/hp180";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const url = new URL(request.url);
    const { from, to } = parseDateRange(url.searchParams.get("from"), url.searchParams.get("to"));
    const lang = url.searchParams.get("lang") === "en" ? "en" : "id";
    const reports = await prisma.machineReport.findMany({
      where: { workDate: { gte: from, lte: to } },
      include: { operator: true },
      orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
    });
    const headers =
      lang === "en"
        ? ["Date", "Operator", "Compressor hours", "Filler hours", "Next service hours", "Kit", "Reference", "Hours remaining", "Status", "Notes"]
        : ["Tanggal", "Operator", "Jam kompresor", "Jam filling machine", "Servis berikutnya", "Kit", "Referensi", "Sisa jam", "Status", "Keterangan"];
    const rows = reports.map((row) => {
      const mark = serviceMark(row.fillerHours);
      const kit = kitAt(mark);
      const timing = serviceStatus(row.fillerHours, mark);
      const status =
        timing.status === "now" ? (lang === "en" ? "Due now" : "Saat ini") : timing.status === "soon" ? (lang === "en" ? "Inside window" : "Jendela 200 jam") : lang === "en" ? "Not due" : "Belum jatuh tempo";
      return [
        row.workDate,
        row.operator.name,
        row.compressorHours,
        row.fillerHours,
        mark,
        kit,
        HP180_KITS[kit].reference,
        timing.remaining,
        status,
        row.notes,
      ];
    });
    const bytes = await workbookBuffer(lang === "en" ? "Machines" : "Data mesin", headers, rows);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="data-mesin-${from}-${to}.xlsx"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
