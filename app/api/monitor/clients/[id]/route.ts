import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { normalizeSafeBaseUrl } from "@/lib/safe-url";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    await requireUser(["admin"]);
    const { id } = await params;
    const body = z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        baseUrl: z.string().trim().url().max(300).optional(),
        apiKey: z.string().trim().min(12).max(200).optional(),
        active: z.boolean().optional(),
      })
      .parse(await request.json());
    let baseUrl: string | undefined;
    if (body.baseUrl !== undefined) {
      const normalized = normalizeSafeBaseUrl(body.baseUrl);
      if (!normalized) throw new ApiError(400, "VALIDATION");
      baseUrl = normalized;
    }
    const existing = await prisma.monitoredClient.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "NOT_FOUND");
    const row = await prisma.monitoredClient.update({
      where: { id },
      data: {
        name: body.name,
        baseUrl,
        apiKey: body.apiKey,
        active: body.active,
      },
    });
    return NextResponse.json({
      client: {
        id: row.id,
        name: row.name,
        baseUrl: row.baseUrl,
        apiKeyMasked: `${row.apiKey.slice(0, 8)}…`,
        active: row.active,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    await requireUser(["admin"]);
    const { id } = await params;
    await prisma.monitoredClient.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
