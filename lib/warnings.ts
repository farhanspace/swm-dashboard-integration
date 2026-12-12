import { monthEnd } from "./finance";

export type WarningItem = {
  key: string;
  kind: "oxygen" | "compressor" | "filler";
  date?: string;
  filled?: number;
  dailyTarget?: number;
  hours?: number;
  serviceAt?: number;
};

function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day));
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export function maintenanceCycle(hours: number) {
  if (!Number.isFinite(hours) || hours < 800) return null;
  const into = Math.round((hours % 1000) * 10) / 10;
  if (into !== 0 && into < 800) return null;
  return Math.floor((hours - 0.05) / 1000);
}

/** Old UI stored a month total. Daily targets stay below 100 cylinders. */
export function asDailyOxygenTarget(cylinders: number, month: string) {
  if (!Number.isFinite(cylinders) || cylinders <= 0) return cylinders;
  if (cylinders < 100) return Math.round(cylinders);
  const days = Number(monthEnd(month).slice(8));
  return Math.max(1, Math.round(cylinders / days));
}

export function oxygenWarnings(
  month: string,
  today: string,
  dailyTarget: number | null,
  filledByDate: Map<string, number>,
) {
  if (!dailyTarget || dailyTarget <= 0 || !today.startsWith(month)) return [];
  const target = asDailyOxygenTarget(dailyTarget, month);
  const warnings: WarningItem[] = [];
  for (let day = 1; day <= Number(monthEnd(month).slice(8)); day += 1) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    if (addDays(date, 2) > today) continue;
    const filled = filledByDate.get(date) ?? 0;
    if (filled + 1e-9 < target) {
      warnings.push({
        key: `oxygen:${date}`,
        kind: "oxygen",
        date,
        filled,
        dailyTarget: target,
      });
    }
  }
  return warnings;
}

export function machineWarnings(compressorHours: number | null, fillerHours: number | null) {
  const warnings: WarningItem[] = [];
  const compressor = compressorHours == null ? null : maintenanceCycle(compressorHours);
  if (compressor != null && compressorHours != null) {
    const serviceAt = (compressor + 1) * 1000;
    warnings.push({
      key: `compressor:${compressor}`,
      kind: "compressor",
      hours: compressorHours,
      serviceAt,
    });
  }
  const filler = fillerHours == null ? null : maintenanceCycle(fillerHours);
  if (filler != null && fillerHours != null) {
    warnings.push({
      key: `filler:${filler}`,
      kind: "filler",
      hours: fillerHours,
      serviceAt: (filler + 1) * 1000,
    });
  }
  return warnings;
}
