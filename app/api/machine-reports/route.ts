import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { assertPhoto, requireMachinePhase } from "@/lib/ops";
import { isOpenOperatorDate, isWorkDate, todayJakarta } from "@/lib/dates";
import { isShift } from "@/lib/shifts";

const hours = z.number().finite().min(0).max(100000);
const schema = z.object({
  compressorHours: hours,
  fillerHours: hours,
  compressorPhotoUrl: z.string().min(1),
  generatorPhotoUrl: z.string().min(1),
  fillerPhotoUrl: z.string().min(1),
  meterPhotoUrl: z.string().min(1),
  notes: z.string().trim().min(1).max(500),
  phase: z.enum(["start", "end"]),
  workDate: z.string().optional(),
});

function toDto(row: {
  id: string;
  workDate: string;
  shift: number;
  phase: string;
  compressorHours: number;
  fillerHours: number;
  compressorPhotoUrl: string;
  generatorPhotoUrl: string;
  fillerPhotoUrl: string;
  meterPhotoUrl: string;
  notes: string;
  createdAt: Date;
  operator: { name: string };
}) {
  return {
    id: row.id,
    workDate: row.workDate,
    shift: row.shift,
    phase: row.phase === "end" ? "end" : "start",
    compressorHours: row.compressorHours,
    fillerHours: row.fillerHours,
    compressorPhotoUrl: row.compressorPhotoUrl,
    generatorPhotoUrl: row.generatorPhotoUrl,
    fillerPhotoUrl: row.fillerPhotoUrl,
    meterPhotoUrl: row.meterPhotoUrl,
    notes: row.notes,
    operatorName: row.operator.name,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(["operator", "company", "admin"]);
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const date = url.searchParams.get("date");
    const ranged = Boolean(from && to);
    if (ranged && (user.role === "company" || user.role === "admin")) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from!) || !/^\d{4}-\d{2}-\d{2}$/.test(to!) || from! > to!) {
        throw new ApiError(400, "DATE_RANGE");
      }
    }
    if (date && user.role === "operator" && !isOpenOperatorDate(date)) {
      throw new ApiError(400, isWorkDate(date) ? "DATE_FUTURE" : "VALIDATION");
    }
    const rows = await prisma.machineReport.findMany({
      where: {
        ...(user.role === "operator" ? { operatorId: user.id } : {}),
        ...(user.role === "operator" && date ? { workDate: date } : {}),
        ...(ranged && (user.role === "company" || user.role === "admin") ? { workDate: { gte: from!, lte: to! } } : {}),
      },
      include: { operator: true },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
      take: ranged ? 500 : 40,
    });
    const dutyDate = date && user.role === "operator" ? date : todayJakarta();
    const shift = user.shiftAssignment;
    let duty = null;
    if (user.role === "operator" && isShift(shift)) {
      const dayRows = await prisma.machineReport.findMany({
        where: { operatorId: user.id, workDate: dutyDate, shift },
        select: { phase: true },
      });
      const fills = await prisma.fillReport.count({ where: { operatorId: user.id, workDate: dutyDate, shift } });
      duty = {
        shift,
        startDone: dayRows.some((row) => row.phase === "start"),
        endDone: dayRows.some((row) => row.phase === "end"),
        hasFill: fills > 0,
      };
    }
    return NextResponse.json({ reports: rows.map(toDto), duty });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    if (!isShift(user.shiftAssignment)) throw new ApiError(400, "WRONG_SHIFT");
    const body = schema.parse(await request.json());
    const workDate = body.workDate ?? todayJakarta();
    if (!isOpenOperatorDate(workDate)) throw new ApiError(400, isWorkDate(workDate) ? "DATE_FUTURE" : "VALIDATION");
    if (body.phase === "end") {
      await requireMachinePhase(user.id, workDate, user.shiftAssignment, "start");
    }
    const compressor = await assertPhoto(body.compressorPhotoUrl, user);
    const generator = await assertPhoto(body.generatorPhotoUrl, user);
    const filler = await assertPhoto(body.fillerPhotoUrl, user);
    const meter = await assertPhoto(body.meterPhotoUrl, user);
    const row = await prisma.machineReport.create({
      data: {
        workDate,
        shift: user.shiftAssignment,
        phase: body.phase,
        compressorHours: body.compressorHours,
        fillerHours: body.fillerHours,
        compressorPhotoUrl: compressor.url,
        compressorPhotoName: compressor.fileName,
        generatorPhotoUrl: generator.url,
        generatorPhotoName: generator.fileName,
        fillerPhotoUrl: filler.url,
        fillerPhotoName: filler.fileName,
        meterPhotoUrl: meter.url,
        meterPhotoName: meter.fileName,
        notes: body.notes,
        operatorId: user.id,
      },
      include: { operator: true },
    });
    return NextResponse.json({ report: toDto(row) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "ALREADY_EXISTS" }, { status: 409 });
    }
    return jsonError(error);
  }
}
