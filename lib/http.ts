import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { demoLoginEnabled } from "./demo";
import { ApiError } from "./errors";

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.code }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  }
  console.error(error);
  const detail = demoLoginEnabled() && error instanceof Error ? error.message.slice(0, 800) : undefined;
  return NextResponse.json(detail ? { error: "SERVER", detail } : { error: "SERVER" }, { status: 500 });
}
