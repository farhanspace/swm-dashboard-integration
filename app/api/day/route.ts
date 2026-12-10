import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { loadDay } from "@/lib/day";
import { jsonError } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const date = new URL(request.url).searchParams.get("date");
    const day = await loadDay(user, date);
    return NextResponse.json(day);
  } catch (error) {
    return jsonError(error);
  }
}
