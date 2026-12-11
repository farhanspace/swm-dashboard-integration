import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "./errors";

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.code }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "VALIDATION" }, { status: 400 });
  }
  console.error(error);
  return NextResponse.json({ error: "SERVER" }, { status: 500 });
}
