import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { cloudDataConfigured, syncNumericDataToCloudflare } from "@/lib/cloud-data";

export async function POST() {
  try {
    await requireUser(["company", "admin"]);
    if (!cloudDataConfigured()) throw new ApiError(503, "STORAGE_UNAVAILABLE");
    const result = await syncNumericDataToCloudflare();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return jsonError(error);
  }
}
