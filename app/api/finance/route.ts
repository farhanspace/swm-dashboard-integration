import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { ACCOUNTS, buildReport, isAccount, monthEnd, type AccountCode, type LedgerRow } from "@/lib/finance";
import { isWorkDate } from "@/lib/dates";

const postSchema = z.object({
  workDate: z.string(),
  memo: z.string().trim().min(2).max(160),
  amount: z.number().int().positive().max(1_000_000_000_000),
  debit: z.string(),
  credit: z.string(),
  categoryId: z.string().trim().max(80).nullable().optional(),
});

const patchSchema = postSchema.extend({
  pairId: z.string().trim().min(1).max(80),
});

async function assertOpen(workDate: string) {
  const closed = await prisma.bookClose.findUnique({ where: { id: "books" } });
  if (closed && workDate <= closed.closedThrough) throw new ApiError(409, "PERIOD_CLOSED");
}

async function syncBooks() {
  const { syncNumericDataToCloudflare } = await import("@/lib/cloud-data");
  void syncNumericDataToCloudflare().catch(() => undefined);
}

async function categoryFor(debit: string, credit: string, categoryId: string | null | undefined) {
  if (debit !== "expense" && credit !== "expense") return null;
  if (!categoryId) throw new ApiError(400, "VALIDATION");
  const category = await prisma.expenseCategory.findUnique({ where: { id: categoryId } });
  if (!category) throw new ApiError(400, "VALIDATION");
  return category.id;
}

async function ensureCategories() {
  const count = await prisma.expenseCategory.count();
  if (count > 0) return;
  await prisma.expenseCategory.createMany({
    data: [
      { id: "cat_gaji", name: "Beban gaji", sortOrder: 1 },
      { id: "cat_listrik", name: "Beban listrik", sortOrder: 2 },
    ],
  });
}

function periodOf(url: URL) {
  const month = url.searchParams.get("month") ?? "";
  const fromQuery = url.searchParams.get("from") ?? "";
  const toQuery = url.searchParams.get("to") ?? "";
  const asOf = url.searchParams.get("asOf") ?? "";
  if (/^\d{4}-\d{2}$/.test(month) && !fromQuery && !toQuery && !asOf) {
    return { from: `${month}-01`, to: monthEnd(month), mode: "month" as const };
  }
  if (isWorkDate(fromQuery) && isWorkDate(toQuery) && fromQuery <= toQuery) {
    return { from: fromQuery, to: toQuery, mode: "range" as const };
  }
  if (isWorkDate(asOf)) return { from: asOf, to: asOf, mode: "asof" as const };
  return null;
}

export async function GET(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const period = periodOf(new URL(request.url));
    if (!period) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    await ensureCategories();
    const [lines, closed, categories] = await Promise.all([
      prisma.ledgerLine.findMany({
        where: { workDate: { lte: period.to } },
        orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.bookClose.findUnique({ where: { id: "books" } }),
      prisma.expenseCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    ]);
    const rows: LedgerRow[] = lines.map((line) => ({
      account: line.account,
      direction: line.direction,
      amount: line.amount,
      workDate: line.workDate,
      pairId: line.pairId,
      memo: line.memo,
      categoryId: line.categoryId,
    }));
    return NextResponse.json({
      mode: period.mode,
      ...buildReport(rows, period.from, period.to, categories),
      closedThrough: closed?.closedThrough ?? null,
      accounts: ACCOUNTS.map((account) => account.code),
      categories: categories.map((category) => ({ id: category.id, name: category.name })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["company", "admin"]);
    const body = postSchema.parse(await request.json());
    if (!isWorkDate(body.workDate) || !isAccount(body.debit) || !isAccount(body.credit) || body.debit === body.credit) {
      return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    }
    await assertOpen(body.workDate);
    const categoryId = await categoryFor(body.debit, body.credit, body.categoryId);
    const pairId = crypto.randomUUID();
    const shared = { pairId, workDate: body.workDate, amount: body.amount, memo: body.memo, categoryId, createdById: user.id };
    await prisma.ledgerLine.createMany({
      data: [
        { ...shared, account: body.debit as AccountCode, direction: "debit" },
        { ...shared, account: body.credit as AccountCode, direction: "credit" },
      ],
    });
    await syncBooks();
    return NextResponse.json({ ok: true, pairId });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const body = patchSchema.parse(await request.json());
    if (!isWorkDate(body.workDate) || !isAccount(body.debit) || !isAccount(body.credit) || body.debit === body.credit) {
      return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    }
    const lines = await prisma.ledgerLine.findMany({ where: { pairId: body.pairId } });
    const debitLine = lines.find((line) => line.direction === "debit");
    const creditLine = lines.find((line) => line.direction === "credit");
    if (lines.length !== 2 || !debitLine || !creditLine) throw new ApiError(404, "NOT_FOUND");
    await assertOpen(debitLine.workDate);
    await assertOpen(body.workDate);
    const categoryId = await categoryFor(body.debit, body.credit, body.categoryId);
    await prisma.$transaction([
      prisma.ledgerLine.update({
        where: { id: debitLine.id },
        data: {
          workDate: body.workDate,
          memo: body.memo,
          amount: body.amount,
          account: body.debit,
          direction: "debit",
          categoryId,
        },
      }),
      prisma.ledgerLine.update({
        where: { id: creditLine.id },
        data: {
          workDate: body.workDate,
          memo: body.memo,
          amount: body.amount,
          account: body.credit,
          direction: "credit",
          categoryId,
        },
      }),
    ]);
    await syncBooks();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const pairId = new URL(request.url).searchParams.get("pairId")?.trim() ?? "";
    if (!pairId) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    const lines = await prisma.ledgerLine.findMany({ where: { pairId } });
    if (lines.length === 0) throw new ApiError(404, "NOT_FOUND");
    await assertOpen(lines[0].workDate);
    await prisma.ledgerLine.deleteMany({ where: { pairId } });
    await syncBooks();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
