import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { prisma } from "./prisma";
import { buildReport, monthEnd, type LedgerRow } from "./finance";
import { todayJakarta } from "./dates";
import { r2Binding } from "./r2";

function r2Client() {
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || "";
  const bucket = process.env.R2_BUCKET || "";
  const account = (process.env.R2_ACCOUNT_ID || "").trim();
  if (!accessKeyId || !secretAccessKey || !bucket || !account) return null;
  return {
    bucket,
    client: new S3Client({
      region: "auto",
      endpoint: `https://${account}.r2.cloudflarestorage.com`,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}

export function cloudDataConfigured() {
  return r2Binding() !== null || r2Client() !== null || d1Configured();
}

export function d1Configured() {
  return Boolean(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN && process.env.CF_D1_DATABASE_ID);
}

async function putR2Json(key: string, value: unknown) {
  const body = JSON.stringify(value);
  const bound = r2Binding();
  if (bound) {
    await bound.put(key, body, { httpMetadata: { contentType: "application/json; charset=utf-8" } });
    return true;
  }
  const store = r2Client();
  if (!store) return false;
  await store.client.send(
    new PutObjectCommand({
      Bucket: store.bucket,
      Key: key,
      Body: Buffer.from(body, "utf8"),
      ContentType: "application/json; charset=utf-8",
    }),
  );
  return true;
}

async function getR2Json<T>(key: string): Promise<T | null> {
  const bound = r2Binding();
  if (bound) {
    try {
      const object = await bound.get(key);
      if (!object) return null;
      return JSON.parse(await object.text()) as T;
    } catch {
      return null;
    }
  }
  const store = r2Client();
  if (!store) return null;
  try {
    const result = await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: key }));
    if (!result.Body) return null;
    const text = await result.Body.transformToString();
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function d1Query(sql: string, params: unknown[] = []) {
  const account = process.env.CF_ACCOUNT_ID!;
  const token = process.env.CF_API_TOKEN!;
  const databaseId = process.env.CF_D1_DATABASE_ID!;
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${databaseId}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`D1 ${response.status}: ${text.slice(0, 200)}`);
  }
  return response.json();
}

export async function ensureD1Schema() {
  if (!d1Configured()) return;
  await d1Query(
    `CREATE TABLE IF NOT EXISTS profit_snapshots (
      month TEXT PRIMARY KEY,
      from_date TEXT NOT NULL,
      to_date TEXT NOT NULL,
      revenue INTEGER NOT NULL,
      cogs INTEGER NOT NULL,
      expense INTEGER NOT NULL,
      profit INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  );
}

function ledgerPayload(lines: LedgerRow[], closedThrough: string | null) {
  return {
    updatedAt: new Date().toISOString(),
    closedThrough,
    lines,
  };
}

export async function syncNumericDataToCloudflare() {
  const [lines, closed, categories] = await Promise.all([
    prisma.ledgerLine.findMany({ orderBy: [{ workDate: "asc" }, { createdAt: "asc" }] }),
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
  const closedThrough = closed?.closedThrough ?? null;
  const month = todayJakarta().slice(0, 7);
  const report = buildReport(rows, `${month}-01`, monthEnd(month), categories);
  const profit = {
    month,
    from: report.from,
    to: report.to,
    closedThrough,
    income: report.income,
    updatedAt: new Date().toISOString(),
  };

  const wroteR2 = await putR2Json("data/ledger.json", ledgerPayload(rows, closedThrough));
  await putR2Json(`data/profit/${month}.json`, profit);
  await putR2Json("data/profit/latest.json", profit);

  if (d1Configured()) {
    await ensureD1Schema();
    await d1Query(
      `INSERT INTO profit_snapshots (month, from_date, to_date, revenue, cogs, expense, profit, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(month) DO UPDATE SET
         from_date=excluded.from_date,
         to_date=excluded.to_date,
         revenue=excluded.revenue,
         cogs=excluded.cogs,
         expense=excluded.expense,
         profit=excluded.profit,
         updated_at=excluded.updated_at`,
      [month, profit.from, profit.to, profit.income.revenue, profit.income.cogs, profit.income.expense, profit.income.profit, profit.updatedAt],
    );
  }

  return { r2: wroteR2, d1: d1Configured(), month, profit: profit.income };
}

export async function readCloudProfit(month: string) {
  const fromR2 = await getR2Json<{
    month: string;
    from: string;
    to: string;
    closedThrough?: string | null;
    income: { revenue: number; cogs: number; expense: number; profit: number };
    updatedAt: string;
  }>(`data/profit/${month}.json`);
  if (fromR2) {
    return { source: "r2" as const, ...fromR2, closedThrough: fromR2.closedThrough ?? null };
  }

  if (d1Configured()) {
    const result = (await d1Query(`SELECT month, from_date, to_date, revenue, cogs, expense, profit, updated_at FROM profit_snapshots WHERE month = ?`, [month])) as {
      result?: { results?: Record<string, unknown>[] }[];
    };
    const row = result.result?.[0]?.results?.[0];
    if (row) {
      return {
        source: "d1" as const,
        month: String(row.month),
        from: String(row.from_date),
        to: String(row.to_date),
        closedThrough: null,
        income: {
          revenue: Number(row.revenue),
          cogs: Number(row.cogs),
          expense: Number(row.expense),
          profit: Number(row.profit),
        },
        updatedAt: String(row.updated_at),
      };
    }
  }
  return null;
}

export async function cloudHealth() {
  return {
    r2: Boolean(r2Binding() || r2Client()),
    d1: d1Configured(),
  };
}

export async function deleteCloudObject(key: string) {
  const bound = r2Binding();
  if (bound) {
    await bound.delete(key).catch(() => undefined);
    return;
  }
  const store = r2Client();
  if (!store) return;
  await store.client.send(new DeleteObjectCommand({ Bucket: store.bucket, Key: key })).catch(() => undefined);
}
