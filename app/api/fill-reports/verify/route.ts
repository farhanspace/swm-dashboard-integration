import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

const schema = z.object({
  id: z.string().min(1),
  verified: z.boolean(),
});

export async function POST(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = schema.parse(await request.json());
    const row = await prisma.fillReport.findUnique({ where: { id: body.id } });
    if (!row) throw new ApiError(404, "NOT_FOUND");
    const updated = await prisma.fillReport.update({
      where: { id: row.id },
      data: { verified: body.verified },
    });
    return NextResponse.json({ id: updated.id, verified: updated.verified });
  } catch (error) {
    return jsonError(error);
  }
}
