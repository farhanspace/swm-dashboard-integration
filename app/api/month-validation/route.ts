import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { todayJakarta } from "@/lib/dates";

function isMonth(value: string) {
  return /^\d{4}-\d{2}$/.test(value);
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(["hospital_management", "company", "admin"]);
    const month = new URL(request.url).searchParams.get("month") || todayJakarta().slice(0, 7);
    if (!isMonth(month)) throw new ApiError(400, "VALIDATION");

    const [row, fills, batches, summaries, events] = await Promise.all([
      prisma.monthValidation.findUnique({ where: { month } }),
      prisma.fillReport.findMany({ where: { workDate: { startsWith: month } }, include: { operator: true }, orderBy: [{ workDate: "asc" }, { startTime: "asc" }] }),
      prisma.fillingBatch.count({ where: { workDate: { startsWith: month } } }),
      prisma.shiftSummary.count({ where: { workDate: { startsWith: month } } }),
      prisma.verificationEvent.findMany({
        where: { targetType: "month", targetId: month },
        include: { user: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);
    const verifier = row?.verifiedById ? await prisma.user.findUnique({ where: { id: row.verifiedById } }) : null;

    const cylinders = fills.reduce((sum, report) => sum + report.cylinders6 + report.cylinders1, 0);
    const days = new Set(fills.map((report) => report.workDate)).size;

    return NextResponse.json({
      month,
      today: todayJakarta(),
      verified: Boolean(row?.verified),
      verifiedByName: verifier?.name ?? null,
      verifiedAt: row?.verifiedAt?.toISOString() ?? null,
      note: row?.note ?? "",
      canVerify: user.role === "hospital_management",
      stats: {
        reports: fills.length,
        cylinders,
        days,
        batches,
        summaries,
      },
      reports: fills.map((report) => ({
        id: report.id,
        workDate: report.workDate,
        startTime: report.startTime,
        endTime: report.endTime,
        cylinders: report.cylinders6 + report.cylinders1,
        shift: report.shift,
        notes: report.notes,
        operatorName: report.operator.name,
        verified: report.verified,
      })),
      recapUrl: row?.recapPdf && (user.role !== "hospital_management" || row.recapSentAt) ? `/api/files/${row.recapPdf}` : null,
      recapSentAt: row?.recapSentAt?.toISOString() ?? null,
      events: events.map((event) => ({
        id: event.id,
        action: event.action === "revoked" ? "revoked" : "verified",
        note: event.note,
        actorName: event.user.name,
        createdAt: event.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
