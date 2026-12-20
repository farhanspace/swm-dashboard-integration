import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiKey } from "@/lib/api-keys";
import { jsonError } from "@/lib/http";
import { buildReport, monthEnd, type LedgerRow } from "@/lib/finance";
import { todayJakarta } from "@/lib/dates";
import { readCloudProfit, syncNumericDataToCloudflare } from "@/lib/cloud-data";

export const runtime = "nodejs";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const ZERO_INCOME = { revenue: 0, cogs: 0, expense: 0, profit: 0 };

export async function GET(request: Request) {
  try {
    await requireApiKey(request);
    const url = new URL(request.url);
    const monthParam = url.searchParams.get("month") ?? todayJakarta().slice(0, 7);
    if (!MONTH_PATTERN.test(monthParam)) {
      return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    }
    const from = `${monthParam}-01`;
    const to = monthEnd(monthParam);

    const lines = await prisma.ledgerLine.findMany({
      orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
    });
    const rows: LedgerRow[] = lines.map((line) => ({
      account: line.account,
      direction: line.direction,
      amount: line.amount,
      workDate: line.workDate,
      pairId: line.pairId,
      memo: line.memo,
      categoryId: line.categoryId,
    }));
    const [close, categories] = await Promise.all([
      prisma.bookClose.findUnique({ where: { id: "books" } }),
      prisma.expenseCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    ]);
    const closedThrough = close?.closedThrough ?? null;

    let status: "final" | "provisional" | "not_reported";
    let source: "database" | "r2" | "d1" | "none";
    let income = ZERO_INCOME;

    const inMonth = rows.some((row) => row.workDate >= from && row.workDate <= to);
    if (inMonth) {
      income = buildReport(rows, from, to, categories).income;
      source = "database";
      status = closedThrough && closedThrough >= to ? "final" : "provisional";
    } else if (rows.length > 0) {
      // The ledger has data, just not for this month: do not fall back to a cloud snapshot.
      source = "none";
      status = "not_reported";
    } else {
      const cloud = await readCloudProfit(monthParam);
      if (cloud) {
        income = cloud.income;
        source = cloud.source;
        status = cloud.closedThrough && cloud.closedThrough >= to ? "final" : "provisional";
      } else {
        source = "none";
        status = "not_reported";
      }
    }

    if (rows.length > 0) {
      void syncNumericDataToCloudflare().catch(() => undefined);
    }

    return NextResponse.json({
      schemaVersion: 1,
      status,
      month: monthParam,
      period: monthParam,
      from,
      to,
      source,
      currency: "IDR",
      generatedAt: new Date().toISOString(),
      closedThrough,
      income,
    });
  } catch (error) {
    return jsonError(error);
  }
}
