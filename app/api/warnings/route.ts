import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { todayJakarta } from "@/lib/dates";
import { machineWarnings, oxygenWarnings, type WarningItem } from "@/lib/warnings";

export async function GET() {
  try {
    const user = await requireUser();
    if (user.role !== "operator" && user.role !== "company") {
      return NextResponse.json({ warnings: [], canDismiss: false });
    }
    const today = todayJakarta();
    const month = today.slice(0, 7);
    const [target, fills, latestMachine, dismissals] = await Promise.all([
      prisma.oxygenTarget.findUnique({ where: { month } }),
      prisma.fillReport.findMany({ where: { workDate: { startsWith: month } } }),
      prisma.machineReport.findFirst({ orderBy: { createdAt: "desc" } }),
      prisma.warningDismissal.findMany(),
    ]);
    const filled = new Map<string, number>();
    for (const row of fills) filled.set(row.workDate, (filled.get(row.workDate) ?? 0) + row.cylinders6 + row.cylinders1);
    const hidden = new Set(dismissals.map((row) => row.key));
    const warnings: WarningItem[] = [
      ...oxygenWarnings(month, today, target?.cylinders ?? null, filled),
      ...machineWarnings(latestMachine?.compressorHours ?? null, latestMachine?.fillerHours ?? null),
    ].filter((warning) => !hidden.has(warning.key));
    return NextResponse.json({ warnings, canDismiss: user.role === "company" });
  } catch (error) {
    return jsonError(error);
  }
}
