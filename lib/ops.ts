import fs from "fs";
import path from "path";
import type { User } from "@prisma/client";
import { ApiError } from "./errors";
import { prisma } from "./prisma";
import { todayJakarta, isWorkDate } from "./dates";
import type { CheckKey, DayPayload, GasType, MachinePhase, MachineStatus, Role } from "./types";
import { CHECK_KEYS } from "./types";

const uploadDir = path.join(process.cwd(), "storage", "uploads");

export function assertPhoto(url: string) {
  const match = /^\/api\/files\/([a-zA-Z0-9._-]+)$/.exec(url);
  if (!match) throw new ApiError(400, "VALIDATION");
  const full = path.join(uploadDir, match[1]);
  if (!full.startsWith(uploadDir)) throw new ApiError(400, "VALIDATION");
  if (!fs.existsSync(full)) throw new ApiError(400, "PHOTO_REQUIRED");
  return { url, fileName: match[1] };
}

export async function openOperatorShift(user: User, workDate: string) {
  if (user.role !== "operator") throw new ApiError(403, "FORBIDDEN");
  if (user.shiftAssignment !== 1 && user.shiftAssignment !== 2) throw new ApiError(400, "WRONG_SHIFT");
  if (!isWorkDate(workDate)) throw new ApiError(400, "VALIDATION");
  if (workDate !== todayJakarta()) throw new ApiError(400, "DATE_CLOSED");
  const attendance = await prisma.attendance.findUnique({
    where: {
      userId_workDate_shift: {
        userId: user.id,
        workDate,
        shift: user.shiftAssignment,
      },
    },
  });
  return { shift: user.shiftAssignment, attendance };
}

export function requireClockedIn(attendance: { clockOutAt: Date | null } | null) {
  if (!attendance) throw new ApiError(400, "CLOCK_REQUIRED");
  if (attendance.clockOutAt) throw new ApiError(400, "SHIFT_CLOSED");
}

export function parseChecklist(raw: string): Record<CheckKey, boolean> {
  const value = JSON.parse(raw) as Partial<Record<CheckKey, boolean>>;
  return {
    pressure_gauge: Boolean(value.pressure_gauge),
    leak_test: Boolean(value.leak_test),
    hoses: Boolean(value.hoses),
    valves: Boolean(value.valves),
    emergency_stop: Boolean(value.emergency_stop),
    area_clear: Boolean(value.area_clear),
  };
}

export function checksPass(checklist: Record<CheckKey, boolean>) {
  return CHECK_KEYS.every((key) => checklist[key]);
}

export function asPhase(value: string): MachinePhase {
  if (value === "pre_start" || value === "shutdown") return value;
  throw new ApiError(400, "VALIDATION");
}

export function asStatus(value: string): MachineStatus {
  if (value === "pass" || value === "attention" || value === "fail") return value;
  throw new ApiError(400, "VALIDATION");
}

export function asGas(value: string): GasType {
  if (
    value === "oxygen" ||
    value === "nitrous" ||
    value === "medical_air" ||
    value === "co2" ||
    value === "nitrogen"
  ) {
    return value;
  }
  throw new ApiError(400, "VALIDATION");
}

export function asRole(value: string): Role {
  if (
    value === "operator" ||
    value === "hospital_management" ||
    value === "company" ||
    value === "admin"
  ) {
    return value;
  }
  throw new ApiError(400, "VALIDATION");
}
