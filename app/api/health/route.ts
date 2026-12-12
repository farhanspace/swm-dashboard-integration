import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cloudHealth } from "@/lib/cloud-data";

export const runtime = "nodejs";

export async function GET() {
  const started = Date.now();
  let database: "ok" | "error" = "ok";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "error";
  }
  const cloud = await cloudHealth();
  const status = database === "ok" ? 200 : 503;
  return NextResponse.json(
    {
      ok: database === "ok",
      service: "swm-fill-log",
      time: new Date().toISOString(),
      latencyMs: Date.now() - started,
      database,
      cloudflare: cloud,
    },
    { status },
  );
}
