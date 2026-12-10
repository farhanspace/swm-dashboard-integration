import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { todayJakarta } from "@/lib/dates";

const schema = z.object({
  batchId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["operator"]);
    const body = schema.parse(await request.json());
    const batch = await prisma.fillingBatch.findUnique({ where: { id: body.batchId } });
    if (!batch || batch.operatorId !== user.id) throw new ApiError(404, "NOT_FOUND");
    if (batch.workDate !== todayJakarta()) throw new ApiError(400, "DATE_CLOSED");
    if (!batch.operatorValidated) {
      await prisma.fillingBatch.update({
        where: { id: batch.id },
        data: { operatorValidated: true, operatorValidatedAt: new Date() },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
