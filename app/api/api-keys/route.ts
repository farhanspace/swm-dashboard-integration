import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/api-keys";

export async function GET() {
  try {
    await requireUser(["company", "admin"]);
    return NextResponse.json({ keys: await listApiKeys() });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(["company", "admin"]);
    const body = z.object({ name: z.string().trim().min(2).max(80) }).parse(await request.json());
    const key = await createApiKey(body.name, user.id);
    return NextResponse.json({ key });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireUser(["company", "admin"]);
    const id = new URL(request.url).searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
    return NextResponse.json(await revokeApiKey(id));
  } catch (error) {
    return jsonError(error);
  }
}
