import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { CHECK_KEYS } from "@/lib/types";
import { assertPhoto, checksPass, openOperatorShift, requireClockedIn } from "@/lib/ops";

const checklistShape = z.object({
  pressure_gauge: z.boolean(),
  leak_test: z.boolean(),
  hoses: z.boolean(),
  valves: z.boolean(),
  emergency_stop: z.boolean(),
  area_clear: z.boolean(),
});

const schema = z.object({
  workDate: z.string(),
  phase: z.enum(["pre_start", "shutdown"]),
  status: z.enum(["pass", "attention", "fail"]),
  checklist: checklistShape,
  notes: z.string().trim().max(2000).optional().nullable(),
  photoUrl: z.string(),
  photoName: z.string().trim().max(180).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    const body = schema.parse(await request.json());
    const { shift, attendance } = await openOperatorShift(user, body.workDate);
    requireClockedIn(attendance);

    if (body.phase === "pre_start" && shift !== 1) throw new ApiError(400, "WRONG_SHIFT");
    if (body.phase === "shutdown" && shift !== 2) throw new ApiError(400, "WRONG_SHIFT");

    const notes = body.notes?.trim() ? body.notes.trim() : null;
    if (body.status === "pass" && !checksPass(body.checklist)) throw new ApiError(400, "CHECKS_REQUIRED");
    if (body.status !== "pass" && (!notes || notes.length < 8)) throw new ApiError(400, "NOTES_REQUIRED");

    if (body.phase === "shutdown") {
      const summary = await prisma.shiftSummary.findUnique({
        where: { workDate_shift: { workDate: body.workDate, shift: 2 } },
      });
      if (!summary) throw new ApiError(400, "SHUTDOWN_NEEDS_SUMMARY");
    }

    const photo = await assertPhoto(body.photoUrl, user);
    if (!CHECK_KEYS.every((key) => key in body.checklist)) throw new ApiError(400, "VALIDATION");

    const row = await prisma.machineCheck.create({
      data: {
        workDate: body.workDate,
        phase: body.phase,
        shift,
        operatorId: user.id,
        status: body.status,
        checklist: JSON.stringify(body.checklist),
        notes,
        photoUrl: photo.url,
        photoName: body.photoName?.trim() || photo.fileName,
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
