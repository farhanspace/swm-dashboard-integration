import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { isWorkDate } from "@/lib/dates";
import { buildOperationsPdf, type RecapRow } from "@/lib/operations-pdf";

export const runtime = "nodejs";

const MONTHS = {
  id: ["JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI", "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"],
  en: ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"],
};

function daySpan(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

function jakartaStamp(value: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("day")}/${pick("month")}/${pick("year")} ${pick("hour")}:${pick("minute")}:${pick("second")}`;
}

export async function GET(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    const lang = url.searchParams.get("lang") === "en" ? "en" : "id";
    if (!isWorkDate(from) || !isWorkDate(to) || from > to || daySpan(from, to) > 62) throw new ApiError(400, "DATE_RANGE");

    const [reports, hospital] = await Promise.all([
      prisma.fillReport.findMany({
        where: { workDate: { gte: from, lte: to } },
        include: { operator: true },
        orderBy: [{ workDate: "asc" }, { shift: "asc" }, { startTime: "asc" }],
      }),
      prisma.user.findFirst({ where: { role: "hospital_management", active: true }, orderBy: { name: "asc" } }),
    ]);
    const monthKeys = [...new Set(reports.map((row) => row.workDate.slice(0, 7)))];
    const monthRows = monthKeys.length
      ? await prisma.monthValidation.findMany({ where: { month: { in: monthKeys }, verified: true } })
      : [];
    const verifiedMonths = new Set(monthRows.map((row) => row.month));
    const months = MONTHS[lang];
    const sameMonth = from.slice(0, 7) === to.slice(0, 7);
    const monthIndex = Number(from.slice(5, 7)) - 1;
    const rows: RecapRow[] = reports.map((row) => {
      const month = Number(row.workDate.slice(5, 7)) - 1;
      const monthKey = row.workDate.slice(0, 7);
      return {
        timestamp: jakartaStamp(row.createdAt),
        officer: row.operator.name,
        day: String(Number(row.workDate.slice(8))),
        month: months[month] ?? "",
        year: row.workDate.slice(0, 4),
        start: row.startTime.replace(":", "."),
        cylinders: String(row.cylinders6 + row.cylinders1),
        end: row.endTime.replace(":", "."),
        shift: `SHIFT ${row.shift}`,
        notes: row.notes,
        verification: verifiedMonths.has(monthKey) ? (lang === "en" ? "Verified" : "Terverifikasi") : lang === "en" ? "Not yet" : "Belum",
      };
    });
    const bytes = await buildOperationsPdf({
      hospital: hospital?.hospitalName || "SWM",
      monthLabel: sameMonth ? `${months[monthIndex]} ${from.slice(0, 4)}` : `${from} - ${to}`,
      fromLabel: sameMonth ? String(Number(from.slice(8))) : from,
      toLabel: sameMonth ? String(Number(to.slice(8))) : to,
      monthCaption: lang === "en" ? "Month" : "Bulan",
      fromCaption: lang === "en" ? "Start date" : "Tanggal mulai",
      toCaption: lang === "en" ? "End date" : "Tanggal selesai",
      empty: lang === "en" ? "No filling records in this range." : "Tidak ada pengisian pada rentang ini.",
      rows,
    });
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="rekap-pengisian-${from}-${to}.pdf"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
