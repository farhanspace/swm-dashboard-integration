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
  batchNumber: z.number().int().min(1).max(99),
  gasType: z.enum(["oxygen", "nitrous", "medical_air", "co2", "nitrogen"]),
  serials: z.array(z.string().trim().min(1).max(40)).length(3),
  pressureBar: z.number().min(1).max(350),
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

    const unique = new Set(body.serials.map((serial) => serial.toLowerCase()));
    if (unique.size !== 3) throw new ApiError(400, "SERIALS_REQUIRED");

    if (shift === 1) {
      const pre = await prisma.machineCheck.findUnique({
        where: { workDate_phase: { workDate: body.workDate, phase: "pre_start" } },
      });
      if (!pre) throw new ApiError(400, "PRESTART_REQUIRED");
    }

    const summary = await prisma.shiftSummary.findUnique({
      where: { workDate_shift: { workDate: body.workDate, shift } },
    });
    if (summary) throw new ApiError(400, "SUMMARY_LOCKED");

    const photo = await assertPhoto(body.photoUrl, user);
    const row = await prisma.fillingBatch.create({
      data: {
        workDate: body.workDate,
        shift,
        batchNumber: body.batchNumber,
        gasType: body.gasType,
        serials: JSON.stringify(body.serials),
        pressureBar: body.pressureBar,
        cylinderCount: 3,
        notes: body.notes?.trim() ? body.notes.trim() : null,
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
