import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { isOpenOperatorDate, isWorkDate, todayJakarta } from "@/lib/dates";
import { requireMachinePhase } from "@/lib/ops";
import { isShift } from "@/lib/shifts";

const count = z.number().int().min(0).max(5);
const schema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  cylinders6: count,
  cylinders1: count,
  shift: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  notes: z.string().trim().min(1).max(500),
  workDate: z.string().optional(),
});

function toDto(row: {
  id: string;
  workDate: string;
  startTime: string;
  endTime: string;
  cylinders6: number;
  cylinders1: number;
  shift: number;
  notes: string;
  createdAt: Date;
  operator: { name: string };
}) {
  return {
    id: row.id,
    workDate: row.workDate,
    startTime: row.startTime,
    endTime: row.endTime,
    cylinders6: row.cylinders6,
    cylinders1: row.cylinders1,
    cylinderCount: row.cylinders6 + row.cylinders1,
    shift: row.shift,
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
    if (date && user.role === "operator" && !isOpenOperatorDate(date)) {
      throw new ApiError(400, isWorkDate(date) ? "DATE_FUTURE" : "VALIDATION");
    }
    if (ranged && (user.role === "company" || user.role === "admin")) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from!) || !/^\d{4}-\d{2}-\d{2}$/.test(to!) || from! > to!) {
        throw new ApiError(400, "DATE_RANGE");
      }
    }
    const rows = await prisma.fillReport.findMany({
      where: {
        ...(user.role === "operator" ? { operatorId: user.id } : {}),
        ...(user.role === "operator" && date ? { workDate: date } : {}),
        ...(ranged && (user.role === "company" || user.role === "admin") ? { workDate: { gte: from!, lte: to! } } : {}),
      },
      include: { operator: true },
      orderBy: [{ workDate: "desc" }, { startTime: "desc" }],
      take: ranged ? 500 : 40,
    });
    return NextResponse.json({ reports: rows.map(toDto) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    const body = schema.parse(await request.json());
    if (body.endTime <= body.startTime) throw new ApiError(400, "END_BEFORE_START");
    if (body.cylinders6 + body.cylinders1 < 1) throw new ApiError(400, "CYLINDERS_REQUIRED");
    if (!isShift(user.shiftAssignment)) throw new ApiError(400, "WRONG_SHIFT");
    if (body.shift !== user.shiftAssignment) throw new ApiError(400, "WRONG_SHIFT");
    const workDate = body.workDate ?? todayJakarta();
    if (!isOpenOperatorDate(workDate)) throw new ApiError(400, isWorkDate(workDate) ? "DATE_FUTURE" : "VALIDATION");
    await requireMachinePhase(user.id, workDate, user.shiftAssignment, "start");
    const row = await prisma.fillReport.create({
      data: {
        workDate,
        startTime: body.startTime,
        endTime: body.endTime,
        cylinders6: body.cylinders6,
        cylinders1: body.cylinders1,
        shift: body.shift,
        notes: body.notes,
        operatorId: user.id,
      },
      include: { operator: true },
    });
    return NextResponse.json({ report: toDto(row) });
  } catch (error) {
    return jsonError(error);
  }
}
