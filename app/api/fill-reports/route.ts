import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { todayJakarta } from "@/lib/dates";

const schema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  cylinderCount: z.number().int().positive().max(10000),
  shift: z.union([z.literal(1), z.literal(2)]),
  notes: z.string().trim().min(1).max(500),
});

function toDto(row: {
  id: string;
  workDate: string;
  startTime: string;
  endTime: string;
  cylinderCount: number;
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
    cylinderCount: row.cylinderCount,
    shift: row.shift,
    notes: row.notes,
    operatorName: row.operator.name,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function GET() {
  try {
    const user = await requireUser(["operator", "company", "admin"]);
    const rows = await prisma.fillReport.findMany({
      where: user.role === "operator" ? { operatorId: user.id } : undefined,
      include: { operator: true },
      orderBy: { createdAt: "desc" },
      take: 40,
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
    const row = await prisma.fillReport.create({
      data: {
        workDate: todayJakarta(),
        startTime: body.startTime,
        endTime: body.endTime,
        cylinderCount: body.cylinderCount,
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
