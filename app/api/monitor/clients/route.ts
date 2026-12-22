import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { normalizeSafeBaseUrl } from "@/lib/safe-url";

function toDto(row: {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  active: boolean;
  lastHealthJson: string | null;
  lastProfitJson: string | null;
  lastCheckedAt: Date | null;
  lastError: string | null;
}) {
  return {
    id: row.id,
    name: row.name,
    baseUrl: row.baseUrl,
    apiKeyMasked: `${row.apiKey.slice(0, 8)}…`,
    active: row.active,
    lastHealth: row.lastHealthJson ? (JSON.parse(row.lastHealthJson) as unknown) : null,
    lastProfit: row.lastProfitJson ? (JSON.parse(row.lastProfitJson) as unknown) : null,
    lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
    lastError: row.lastError,
  };
}

export async function GET() {
  try {
    await requireUser(["monitor", "admin"]);
    const rows = await prisma.monitoredClient.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({ clients: rows.map(toDto) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireUser(["admin"]);
    const body = z
      .object({
        name: z.string().trim().min(2).max(80),
        baseUrl: z.string().trim().url().max(300),
        apiKey: z.string().trim().min(12).max(200),
        active: z.boolean().optional().default(true),
      })
      .parse(await request.json());
    const baseUrl = normalizeSafeBaseUrl(body.baseUrl);
    if (!baseUrl) throw new ApiError(400, "VALIDATION");
    const row = await prisma.monitoredClient.create({
      data: {
        name: body.name,
        baseUrl,
        apiKey: body.apiKey,
        active: body.active,
      },
    });
    return NextResponse.json({ client: toDto(row) });
  } catch (error) {
    return jsonError(error);
  }
}
