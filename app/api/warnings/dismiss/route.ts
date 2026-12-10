import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

const schema = z.object({
  key: z.string().regex(/^(oxygen:\d{4}-\d{2}-\d{2}|compressor:\d+|filler:\d+)$/),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["company"]);
    const body = schema.parse(await request.json());
    await prisma.warningDismissal.upsert({
      where: { key: body.key },
      update: { dismissedById: user.id, dismissedAt: new Date() },
      create: { key: body.key, dismissedById: user.id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
