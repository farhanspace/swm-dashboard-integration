import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { HP180_KITS, HP180_PARTS, cycleFrom, kitAt, serviceMark, serviceStatus } from "@/lib/hp180";

export async function GET() {
  try {
    await requireUser(["company", "admin"]);
    const latest = await prisma.machineReport.findFirst({ orderBy: [{ workDate: "desc" }, { createdAt: "desc" }], include: { operator: true } });
    const hours = latest?.fillerHours ?? null;
    const mark = hours == null ? 1000 : serviceMark(hours);
    const kit = kitAt(mark);
    const timing = hours == null ? null : serviceStatus(hours, mark);
    return NextResponse.json({
      fillerHours: hours,
      compressorHours: latest?.compressorHours ?? null,
      workDate: latest?.workDate ?? null,
      operatorName: latest?.operator.name ?? null,
      service: {
        mark,
        kit,
        reference: HP180_KITS[kit].reference,
        every: HP180_KITS[kit].every,
        remaining: timing?.remaining ?? null,
        status: timing?.status ?? "later",
      },
      parts: HP180_PARTS.filter((part) => part.kits.includes(kit)),
      inspect: HP180_PARTS.filter((part) => part.kits.length === 0),
      cycle: cycleFrom(mark),
    });
  } catch (error) {
    return jsonError(error);
  }
}
