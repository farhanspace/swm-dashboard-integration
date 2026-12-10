import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

const schema = z.object({
  targetType: z.enum(["batch", "summary"]),
  targetId: z.string().min(1),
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

    if (body.targetType === "batch") {
      const existing = await prisma.fillingBatch.findUnique({ where: { id: body.targetId } });
      if (!existing) throw new ApiError(404, "NOT_FOUND");
      await prisma.$transaction([
        prisma.fillingBatch.update({ where: { id: body.targetId }, data: stamp }),
        prisma.verificationEvent.create({
          data: {
            targetType: "batch",
            targetId: body.targetId,
            action: body.verified ? "verified" : "revoked",
            userId: user.id,
            note,
          },
        }),
      ]);
    } else {
      const existing = await prisma.shiftSummary.findUnique({ where: { id: body.targetId } });
      if (!existing) throw new ApiError(404, "NOT_FOUND");
      await prisma.$transaction([
        prisma.shiftSummary.update({ where: { id: body.targetId }, data: stamp }),
        prisma.verificationEvent.create({
          data: {
            targetType: "summary",
            targetId: body.targetId,
            action: body.verified ? "verified" : "revoked",
            userId: user.id,
            note,
          },
        }),
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
