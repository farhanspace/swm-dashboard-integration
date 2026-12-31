export type Role = "operator" | "hospital_management" | "company" | "admin" | "monitor";
export type GasType = "oxygen" | "nitrous" | "medical_air" | "co2" | "nitrogen";
export type MachinePhase = "pre_start" | "shutdown";
export type MachineStatus = "pass" | "attention" | "fail";
export type CheckKey =
  | "pressure_gauge"
  | "leak_test"
  | "hoses"
  | "valves"
  | "emergency_stop"
  | "area_clear";

export const ROLES: Role[] = ["operator", "hospital_management", "company", "admin", "monitor"];
export const GAS_TYPES: GasType[] = ["oxygen", "nitrous", "medical_air", "co2", "nitrogen"];
export const CHECK_KEYS: CheckKey[] = [
  "pressure_gauge",
  "leak_test",
  "hoses",
  "valves",
  "emergency_stop",
  "area_clear",
];
export const MACHINE_STATUS: MachineStatus[] = ["pass", "attention", "fail"];

export type PublicUser = {
  id: string;
  email: string;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  shiftAssignment: number | null;
  station: string | null;
  hospitalName: string | null;
};

export type AttendanceDto = {
  id: string;
  workDate: string;
  shift: number;
  clockInAt: string;
  clockOutAt: string | null;
  note: string | null;
  operatorId: string;
  operatorName: string;
  station: string | null;
};

export type MachineCheckDto = {
  id: string;
  workDate: string;
  phase: MachinePhase;
  shift: number;
  status: MachineStatus;
  checklist: Record<CheckKey, boolean>;
  notes: string | null;
  photoUrl: string | null;
  photoName: string | null;
  operatorId: string;
  operatorName: string;
  createdAt: string;
};

export type BatchDto = {
  id: string;
  workDate: string;
  shift: number;
  batchNumber: number;
  gasType: GasType;
  serials: string[];
  pressureBar: number;
  cylinderCount: number;
  notes: string | null;
  photoUrl: string | null;
  photoName: string | null;
  operatorId: string;
  operatorName: string;
  createdAt: string;
  operatorValidated: boolean;
  operatorValidatedAt: string | null;
  verified: boolean;
  verifiedByName: string | null;
  verifiedAt: string | null;
  verificationNote: string | null;
};

export type SummaryDto = {
  id: string;
  workDate: string;
  shift: number;
  totalBatches: number;
  totalCylinders: number;
  notes: string | null;
  photoUrl: string | null;
  photoName: string | null;
  operatorId: string;
  operatorName: string;
  createdAt: string;
  verified: boolean;
  verifiedByName: string | null;
  verifiedAt: string | null;
  verificationNote: string | null;
};

export type EventDto = {
  id: string;
  targetType: "batch" | "summary";
  targetId: string;
  action: "verified" | "revoked";
  actorName: string;
  note: string | null;
  createdAt: string;
};

export type DayPayload = {
  today: string;
  date: string;
  permissions: { log: boolean; verify: boolean };
  needsShift: boolean;
  attendance: AttendanceDto[];
  machineChecks: MachineCheckDto[];
  batches: BatchDto[];
  summaries: SummaryDto[];
  events: EventDto[];
  preStartContext: MachineCheckDto | null;
};

export function homeFor(role: Role) {
  switch (role) {
    case "operator":
      return "/operator";
    case "hospital_management":
      return "/hospital/contract";
    case "company":
      return "/company";
    case "admin":
      return "/admin";
    case "monitor":
      return "/monitor";
  }
}

export function canOpen(role: Role, path: string) {
  if (path.startsWith("/operator")) return role === "operator";
  if (path.startsWith("/hospital")) return role === "hospital_management";
  if (path.startsWith("/company")) return role === "company" || role === "admin";
  if (path.startsWith("/admin")) return role === "admin";
  if (path.startsWith("/monitor")) return role === "monitor" || role === "admin";
  return true;
}
