import type { MessageKey } from "./i18n";

export const SHIFTS = [1, 2, 3] as const;
export type ShiftNo = (typeof SHIFTS)[number];

export function isShift(value: number | null | undefined): value is ShiftNo {
  return value === 1 || value === 2 || value === 3;
}

export function shiftKey(shift: number): MessageKey {
  if (shift === 2) return "shift.2";
  if (shift === 3) return "shift.3";
  return "shift.1";
}
