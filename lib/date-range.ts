import { isWorkDate } from "./dates";
import { ApiError } from "./errors";

export function validExportRange(from: string, to: string, format: "pdf" | "xlsx") {
  if (!isWorkDate(from) || !isWorkDate(to) || from > to) return false;
  const maxDays = format === "pdf" ? 62 : 366;
  return Date.parse(to) - Date.parse(from) <= maxDays * 86_400_000;
}

export function parseDateRange(from: string | null, to: string | null, format: "pdf" | "xlsx" = "xlsx") {
  if (!from || !to || !validExportRange(from, to, format)) throw new ApiError(400, "DATE_RANGE");
  return { from, to };
}
