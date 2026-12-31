import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { openOperatorShift } from "@/lib/ops";

const schema = z.object({
  action: z.enum(["in", "out"]),
  workDate: z.string(),
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    const body = schema.parse(await request.json());
    const { shift } = await openOperatorShift(user, body.workDate);
    const attendance = await prisma.attendance.findFirst({
      where: { userId: user.id, workDate: body.workDate },
    });
    const note = body.note?.trim() ? body.note.trim() : null;

    if (body.action === "in") {
      if (attendance) throw new ApiError(409, "ALREADY_CLOCKED_IN");
      const row = await prisma.attendance.create({
        data: {
          userId: user.id,
          workDate: body.workDate,
          shift,
          clockInAt: new Date(),
          note,
        },
      });
      return NextResponse.json({ id: row.id });
    }

    if (!attendance) throw new ApiError(400, "NOT_CLOCKED_IN");
    if (attendance.clockOutAt) throw new ApiError(400, "SHIFT_CLOSED");
    await prisma.attendance.update({
      where: { id: attendance.id },
      data: { clockOutAt: new Date(), note: note ?? attendance.note },
    });
    return NextResponse.json({ id: attendance.id });
  } catch (error) {
    return jsonError(error);
  }
}
