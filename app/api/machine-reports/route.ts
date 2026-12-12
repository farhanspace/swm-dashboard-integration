import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { assertPhoto } from "@/lib/ops";
import { todayJakarta } from "@/lib/dates";

const hours = z.number().finite().min(0).max(100000);
const schema = z.object({
  compressorHours: hours,
  fillerHours: hours,
  compressorPhotoUrl: z.string().min(1),
  generatorPhotoUrl: z.string().min(1),
  fillerPhotoUrl: z.string().min(1),
  meterPhotoUrl: z.string().min(1),
  notes: z.string().trim().min(1).max(500),
});

function toDto(row: {
  id: string;
  workDate: string;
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
    const ranged = Boolean(from && to);
    if (ranged && (user.role === "company" || user.role === "admin")) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from!) || !/^\d{4}-\d{2}-\d{2}$/.test(to!) || from! > to!) {
        throw new ApiError(400, "DATE_RANGE");
      }
    }
    const rows = await prisma.machineReport.findMany({
      where: {
        ...(user.role === "operator" ? { operatorId: user.id } : {}),
        ...(ranged && (user.role === "company" || user.role === "admin") ? { workDate: { gte: from!, lte: to! } } : {}),
      },
      include: { operator: true },
      orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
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
    const compressor = await assertPhoto(body.compressorPhotoUrl, user);
    const generator = await assertPhoto(body.generatorPhotoUrl, user);
    const filler = await assertPhoto(body.fillerPhotoUrl, user);
    const meter = await assertPhoto(body.meterPhotoUrl, user);
    const row = await prisma.machineReport.create({
      data: {
        workDate: todayJakarta(),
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
    return jsonError(error);
  }
}
