import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { probeClient } from "@/lib/monitor-fetch";
import { todayJakarta } from "@/lib/dates";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    await requireUser(["monitor", "admin"]);
    const { id } = await params;
    const month = new URL(request.url).searchParams.get("month") ?? todayJakarta().slice(0, 7);
    const client = await prisma.monitoredClient.findUnique({ where: { id } });
    if (!client) throw new ApiError(404, "NOT_FOUND");
    const result = await probeClient(client.baseUrl, client.apiKey, month);
    const row = await prisma.monitoredClient.update({
      where: { id },
      data: {
        lastHealthJson: result.health ? JSON.stringify(result.health) : null,
        lastProfitJson: result.profit ? JSON.stringify(result.profit) : null,
        lastCheckedAt: result.checkedAt,
        lastError: result.error,
      },
    });
    return NextResponse.json({
      client: {
        id: row.id,
        name: row.name,
        baseUrl: row.baseUrl,
        lastHealth: result.health,
        lastProfit: result.profit,
        lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
        lastError: row.lastError,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
