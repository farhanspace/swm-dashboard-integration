import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { loadDay } from "@/lib/day";
import { jsonError } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import type { DayPayload } from "@/lib/types";

function cell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function table(headers: string[], rows: (string | number | null)[][]) {
  return [headers.map(cell).join(","), ...rows.map((row) => row.map(cell).join(","))].join("\r\n");
}

function build(kind: string, day: DayPayload) {
  if (kind === "summaries") {
    return table(
      ["date", "shift", "batches", "cylinders", "operator", "logged_at", "verified", "verifier", "verified_at", "note"],
      day.summaries.map((row) => [
        row.workDate,
        row.shift,
        row.totalBatches,
        row.totalCylinders,
        row.operatorName,
        row.createdAt,
        row.verified ? "yes" : "no",
        row.verifiedByName,
        row.verifiedAt,
        row.notes,
      ]),
    );
  }
  if (kind === "attendance") {
    return table(
      ["date", "shift", "operator", "station", "clock_in", "clock_out", "note"],
      day.attendance.map((row) => [row.workDate, row.shift, row.operatorName, row.station, row.clockInAt, row.clockOutAt, row.note]),
    );
  }
  if (kind === "machine") {
    return table(
      ["date", "phase", "shift", "status", "operator", "logged_at", "note"],
      day.machineChecks.map((row) => [row.workDate, row.phase, row.shift, row.status, row.operatorName, row.createdAt, row.notes]),
    );
  }
  return table(
    ["date", "shift", "batch", "gas", "serials", "pressure_bar", "operator", "logged_at", "verified", "verifier", "verified_at", "note"],
    day.batches.map((row) => [
      row.workDate,
      row.shift,
      row.batchNumber,
      row.gasType,
      row.serials.join(" | "),
      row.pressureBar,
      row.operatorName,
      row.createdAt,
      row.verified ? "yes" : "no",
      row.verifiedByName,
      row.verifiedAt,
      row.notes,
    ]),
  );
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(["company", "admin"]);
    const url = new URL(request.url);
    const date = url.searchParams.get("date");
    const kind = url.searchParams.get("kind") || "batches";
    if (!["batches", "summaries", "attendance", "machine"].includes(kind)) {
      throw new ApiError(400, "VALIDATION");
    }
    const day = await loadDay(user, date);
    const body = `\uFEFF${build(kind, day)}`;
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="swm-${kind}-${day.date}.csv"`,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
