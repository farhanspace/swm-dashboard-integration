import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ACCOUNTS, buildStatements, isAccount, monthEnd, type AccountCode } from "@/lib/finance";
import { isWorkDate } from "@/lib/dates";

const postSchema = z.object({
  workDate: z.string(),
  memo: z.string().trim().min(2).max(160),
  amount: z.number().int().positive().max(1_000_000_000_000),
  debit: z.string(),
  credit: z.string(),
});

export async function GET(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const month = new URL(request.url).searchParams.get("month") ?? "";
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    }
    const lines = await prisma.ledgerLine.findMany({
      where: { workDate: { lte: monthEnd(month) } },
      orderBy: [{ workDate: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({
      ...buildStatements(lines, month),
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
    const pairId = crypto.randomUUID();
    const shared = { pairId, workDate: body.workDate, amount: body.amount, memo: body.memo, createdById: user.id };
    await prisma.ledgerLine.createMany({
      data: [
        { ...shared, account: body.debit as AccountCode, direction: "debit" },
        { ...shared, account: body.credit as AccountCode, direction: "credit" },
      ],
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
