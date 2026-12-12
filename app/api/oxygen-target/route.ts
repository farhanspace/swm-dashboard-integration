import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { todayJakarta } from "@/lib/dates";
import { asDailyOxygenTarget } from "@/lib/warnings";

export async function GET() {
  try {
    await requireUser(["company", "admin"]);
    const month = todayJakarta().slice(0, 7);
    const target = await prisma.oxygenTarget.findUnique({ where: { month } });
    if (!target) return NextResponse.json({ month, cylinders: null });
    const cylinders = asDailyOxygenTarget(target.cylinders, month);
    if (cylinders !== target.cylinders) {
      await prisma.oxygenTarget.update({ where: { month }, data: { cylinders } });
    }
    return NextResponse.json({ month, cylinders });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = z.object({ cylinders: z.number().int().positive().max(500) }).parse(await request.json());
    const month = todayJakarta().slice(0, 7);
    const cylinders = asDailyOxygenTarget(body.cylinders, month);
    const target = await prisma.oxygenTarget.upsert({
      where: { month },
      update: { cylinders },
      create: { month, cylinders },
    });
    return NextResponse.json({ month, cylinders: target.cylinders });
  } catch (error) {
    return jsonError(error);
  }
}
