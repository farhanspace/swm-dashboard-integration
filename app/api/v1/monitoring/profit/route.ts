import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiKey } from "@/lib/api-keys";
import { jsonError } from "@/lib/http";
import { buildReport, monthEnd, type LedgerRow } from "@/lib/finance";
import { todayJakarta } from "@/lib/dates";
import { readCloudProfit, syncNumericDataToCloudflare } from "@/lib/cloud-data";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireApiKey(request);
    const url = new URL(request.url);
    const monthParam = url.searchParams.get("month") ?? todayJakarta().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthParam)) {
      return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    }
    const from = `${monthParam}-01`;
    const to = monthEnd(monthParam);

    const lines = await prisma.ledgerLine.findMany({
      where: { workDate: { lte: to } },
      orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
    });
    const rows: LedgerRow[] = lines.map((line) => ({
      account: line.account,
      direction: line.direction,
      amount: line.amount,
      workDate: line.workDate,
      pairId: line.pairId,
      memo: line.memo,
    }));

    let source: "database" | "r2" | "d1" = "database";
    let income = buildReport(rows, from, to).income;

    if (rows.length === 0) {
      const cloud = await readCloudProfit(monthParam);
      if (cloud) {
        source = cloud.source;
        income = cloud.income;
      }
    } else {
      void syncNumericDataToCloudflare().catch(() => undefined);
    }

    return NextResponse.json({
      month: monthParam,
      from,
      to,
      source,
      currency: "IDR",
      income,
    });
  } catch (error) {
    return jsonError(error);
  }
}
