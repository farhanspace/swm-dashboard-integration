import { HP180_KITS, kitAt, serviceMark, serviceStatus } from "./hp180";
import type { Lang } from "./i18n";
import { prisma } from "./prisma";

export async function reportSheet(report: "operations" | "machines", from: string, to: string, lang: Lang) {
  const where = { workDate: { gte: from, lte: to } };
  const include = { operator: { select: { name: true } } };
  const english = lang === "en";

  if (report === "operations") {
    const records = await prisma.fillReport.findMany({
      where,
      include,
      orderBy: [{ workDate: "asc" }, { shift: "asc" }, { startTime: "asc" }],
    });
    return {
      name: english ? "Filling" : "Pengisian",
      headers: english
        ? ["Date", "Start", "End", "6 m3", "1 m3", "Total cylinders", "Shift", "Notes", "Operator"]
        : ["Tanggal", "Jam mulai", "Jam berakhir", "Tabung 6 m3", "Tabung 1 m3", "Jumlah tabung", "Sif", "Keterangan", "Operator"],
      rows: records.map((row) => [
        row.workDate,
        row.startTime,
        row.endTime,
        row.cylinders6,
        row.cylinders1,
        row.cylinders6 + row.cylinders1,
        row.shift,
        row.notes,
        row.operator.name,
      ]),
    };
  }

  const records = await prisma.machineReport.findMany({
    where,
    include,
    orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
  });
  const statuses = english
    ? { now: "Due now", soon: "Inside window", later: "Not due" }
    : { now: "Saat ini", soon: "Jendela 200 jam", later: "Belum jatuh tempo" };
  return {
    name: english ? "Machines" : "Data mesin",
    headers: english
      ? ["Date", "Operator", "Compressor hours", "Filler hours", "Next service hours", "Kit", "Reference", "Hours remaining", "Status", "Notes"]
      : ["Tanggal", "Operator", "Jam kompresor", "Jam filling machine", "Servis berikutnya", "Kit", "Referensi", "Sisa jam", "Status", "Keterangan"],
    rows: records.map((row) => {
      const mark = serviceMark(row.fillerHours);
      const kit = kitAt(mark);
      const timing = serviceStatus(row.fillerHours, mark);
      return [
        row.workDate,
        row.operator.name,
        row.compressorHours,
        row.fillerHours,
        mark,
        kit,
        HP180_KITS[kit].reference,
        timing.remaining,
        statuses[timing.status],
        row.notes,
      ];
    }),
  };
}
