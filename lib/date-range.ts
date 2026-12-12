import { isWorkDate } from "./dates";
import { ApiError } from "./errors";

export function parseDateRange(from: string | null, to: string | null) {
  if (!from || !to || !isWorkDate(from) || !isWorkDate(to) || from > to) throw new ApiError(400, "DATE_RANGE");
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (Math.round((end - start) / 86_400_000) > 366) throw new ApiError(400, "DATE_RANGE");
  return { from, to };
}
