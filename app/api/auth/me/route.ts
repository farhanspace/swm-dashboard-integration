import { NextResponse } from "next/server";
import { requireUser, toPublic } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ user: toPublic(user) });
  } catch (error) {
    return jsonError(error);
  }
}
