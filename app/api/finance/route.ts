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
});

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
    const [lines, closed] = await Promise.all([
      prisma.ledgerLine.findMany({
        where: { workDate: { lte: period.to } },
        orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.bookClose.findUnique({ where: { id: "books" } }),
    ]);
    const rows: LedgerRow[] = lines.map((line) => ({
      account: line.account,
      direction: line.direction,
      amount: line.amount,
      workDate: line.workDate,
      pairId: line.pairId,
      memo: line.memo,
    }));
    return NextResponse.json({
      mode: period.mode,
      ...buildReport(rows, period.from, period.to),
      closedThrough: closed?.closedThrough ?? null,
      accounts: ACCOUNTS.map((account) => account.code),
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
    const closed = await prisma.bookClose.findUnique({ where: { id: "books" } });
    if (closed && body.workDate <= closed.closedThrough) throw new ApiError(409, "PERIOD_CLOSED");
    const pairId = crypto.randomUUID();
    const shared = { pairId, workDate: body.workDate, amount: body.amount, memo: body.memo, createdById: user.id };
    await prisma.ledgerLine.createMany({
      data: [
        { ...shared, account: body.debit as AccountCode, direction: "debit" },
        { ...shared, account: body.credit as AccountCode, direction: "credit" },
      ],
    });
    const { syncNumericDataToCloudflare } = await import("@/lib/cloud-data");
    void syncNumericDataToCloudflare().catch(() => undefined);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
