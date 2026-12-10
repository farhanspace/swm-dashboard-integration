import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { isWorkDate } from "@/lib/dates";

const schema = z.object({
  through: z.string(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(["company", "admin"]);
    const body = schema.parse(await request.json());
    if (!isWorkDate(body.through)) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    const row = await prisma.bookClose.upsert({
      where: { id: "books" },
      create: { id: "books", closedThrough: body.through, closedById: user.id },
      update: { closedThrough: body.through, closedById: user.id, closedAt: new Date() },
    });
    return NextResponse.json({ closedThrough: row.closedThrough });
  } catch (error) {
    return jsonError(error);
  }
}
