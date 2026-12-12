import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { todayJakarta } from "@/lib/dates";

export async function GET() {
  try {
    await requireUser(["company", "admin"]);
    const month = todayJakarta().slice(0, 7);
    const target = await prisma.oxygenTarget.findUnique({ where: { month } });
    return NextResponse.json({
      month,
      cylinders: target?.cylinders ?? null,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = z.object({ cylinders: z.number().int().positive().max(100000) }).parse(await request.json());
    const month = todayJakarta().slice(0, 7);
    const target = await prisma.oxygenTarget.upsert({
      where: { month },
      update: { cylinders: body.cylinders },
      create: { month, cylinders: body.cylinders },
    });
    return NextResponse.json({ month, cylinders: target.cylinders });
  } catch (error) {
    return jsonError(error);
  }
}
