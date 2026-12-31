import { prisma } from "./prisma";
import { buildOperationsPdf, type RecapRow } from "./operations-pdf";

const MONTHS = {
  id: ["JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI", "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"],
  en: ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"],
};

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

function lastDay(month: string) {
  const year = Number(month.slice(0, 4));
  const index = Number(month.slice(5, 7));
  return String(new Date(Date.UTC(year, index, 0)).getUTCDate()).padStart(2, "0");
}

export async function buildMonthRecapPdf(month: string, lang: "id" | "en" = "id") {
  const from = `${month}-01`;
  const to = `${month}-${lastDay(month)}`;
  const reports = await prisma.fillReport.findMany({
    where: { workDate: { gte: from, lte: to } },
    include: { operator: true },
    orderBy: [{ workDate: "asc" }, { shift: "asc" }, { startTime: "asc" }],
  });
  const months = MONTHS[lang];
  const monthIndex = Number(month.slice(5, 7)) - 1;
  const rows: RecapRow[] = reports.map((row) => ({
    timestamp: jakartaStamp(row.createdAt),
    officer: row.operator.name,
    day: String(Number(row.workDate.slice(8))),
    month: months[Number(row.workDate.slice(5, 7)) - 1] ?? "",
    year: row.workDate.slice(0, 4),
    start: row.startTime.replace(":", "."),
    cylinders: String(row.cylinders6 + row.cylinders1),
    end: row.endTime.replace(":", "."),
    shift: `SHIFT ${row.shift}`,
    notes: row.notes,
    verification: row.verified ? (lang === "en" ? "Verified" : "Terverifikasi") : lang === "en" ? "Not yet" : "Belum",
  }));
  return buildOperationsPdf({
    hospital: "RSUD Komodo",
    monthLabel: `${months[monthIndex]} ${month.slice(0, 4)}`,
    fromLabel: "1",
    toLabel: String(Number(to.slice(8))),
    monthCaption: lang === "en" ? "Month" : "Bulan",
    fromCaption: lang === "en" ? "Start date" : "Tanggal mulai",
    toCaption: lang === "en" ? "End date" : "Tanggal selesai",
    empty: lang === "en" ? "No filling records in this month." : "Tidak ada pengisian pada bulan ini.",
    rows,
  });
}
