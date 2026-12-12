import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

const schema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  verified: z.boolean(),
  note: z.string().trim().max(1000).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["hospital_management"]);
    const body = schema.parse(await request.json());
    const note = body.note?.trim() ? body.note.trim() : null;
    const stamp = {
      verified: body.verified,
      verifiedById: body.verified ? user.id : null,
      verifiedAt: body.verified ? new Date() : null,
      verificationNote: body.verified ? note : null,
    };

    await prisma.$transaction([
      prisma.monthValidation.upsert({
        where: { month: body.month },
        create: {
          month: body.month,
          verified: body.verified,
          verifiedById: stamp.verifiedById,
          verifiedAt: stamp.verifiedAt,
          note,
        },
        update: {
          verified: body.verified,
          verifiedById: stamp.verifiedById,
          verifiedAt: stamp.verifiedAt,
          note,
        },
      }),
      prisma.fillingBatch.updateMany({
        where: { workDate: { startsWith: body.month } },
        data: stamp,
      }),
      prisma.shiftSummary.updateMany({
        where: { workDate: { startsWith: body.month } },
        data: stamp,
      }),
      prisma.verificationEvent.create({
        data: {
          targetType: "month",
          targetId: body.month,
          action: body.verified ? "verified" : "revoked",
          userId: user.id,
          note,
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) return jsonError(new ApiError(400, "VALIDATION"));
    return jsonError(error);
  }
}
