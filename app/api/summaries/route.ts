import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { assertPhoto, openOperatorShift, requireMachinePhase } from "@/lib/ops";

const schema = z.object({
  workDate: z.string(),
  notes: z.string().trim().max(2000).optional().nullable(),
  photoUrl: z.string(),
  photoName: z.string().trim().max(180).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    const body = schema.parse(await request.json());
    const { shift } = await openOperatorShift(user, body.workDate);
    await requireMachinePhase(user.id, body.workDate, shift, "start");
    await requireMachinePhase(user.id, body.workDate, shift, "end");

    if (shift === 1) {
      const pre = await prisma.machineCheck.findUnique({
        where: { workDate_phase: { workDate: body.workDate, phase: "pre_start" } },
      });
      if (!pre) throw new ApiError(400, "PRESTART_REQUIRED");
    }

    const batches = await prisma.fillingBatch.findMany({
      where: { workDate: body.workDate, shift },
    });
    const notes = body.notes?.trim() ? body.notes.trim() : null;
    if (batches.length === 0 && (!notes || notes.length < 8)) throw new ApiError(400, "NO_BATCHES");

    const photo = await assertPhoto(body.photoUrl, user);
    const row = await prisma.shiftSummary.create({
      data: {
        workDate: body.workDate,
        shift,
        totalBatches: batches.length,
        totalCylinders: batches.reduce((sum, batch) => sum + batch.cylinderCount, 0),
        notes,
        photoUrl: photo.url,
        photoName: body.photoName?.trim() || photo.fileName,
        operatorId: user.id,
      },
    });
    return NextResponse.json({ id: row.id });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "ALREADY_EXISTS" }, { status: 409 });
    }
    return jsonError(error);
  }
}
