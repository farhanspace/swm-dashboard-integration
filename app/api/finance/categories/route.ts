import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";

const nameSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function POST(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = nameSchema.parse(await request.json());
    const last = await prisma.expenseCategory.findFirst({ orderBy: { sortOrder: "desc" } });
    const category = await prisma.expenseCategory.create({
      data: { name: body.name, sortOrder: (last?.sortOrder ?? 0) + 1 },
    });
    return NextResponse.json({ category: { id: category.id, name: category.name } });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = nameSchema.extend({ id: z.string().trim().min(1).max(80) }).parse(await request.json());
    const existing = await prisma.expenseCategory.findUnique({ where: { id: body.id } });
    if (!existing) throw new ApiError(404, "NOT_FOUND");
    const category = await prisma.expenseCategory.update({
      where: { id: body.id },
      data: { name: body.name },
    });
    return NextResponse.json({ category: { id: category.id, name: category.name } });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
    if (!id) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    const existing = await prisma.expenseCategory.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "NOT_FOUND");
    const used = await prisma.ledgerLine.count({ where: { categoryId: id } });
    if (used > 0) throw new ApiError(409, "CATEGORY_IN_USE");
    await prisma.expenseCategory.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
