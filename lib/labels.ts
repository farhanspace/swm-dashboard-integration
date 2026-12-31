import type { MessageKey } from "./i18n";
import type { CheckKey, GasType, MachinePhase, MachineStatus, Role } from "./types";
import type { CompanyStepId, StepId } from "./workflow";

export const ROLE_LABEL: Record<Role, MessageKey> = {
  operator: "role.operator",
  hospital_management: "role.hospital_management",
  company: "role.company",
  admin: "role.admin",
  monitor: "role.monitor",
};

export const GAS_LABEL: Record<GasType, MessageKey> = {
  oxygen: "gas.oxygen",
  nitrous: "gas.nitrous",
  medical_air: "gas.medical_air",
  co2: "gas.co2",
  nitrogen: "gas.nitrogen",
};

export const CHECK_LABEL: Record<CheckKey, MessageKey> = {
  pressure_gauge: "checklist.pressure_gauge",
  leak_test: "checklist.leak_test",
  hoses: "checklist.hoses",
  valves: "checklist.valves",
  emergency_stop: "checklist.emergency_stop",
  area_clear: "checklist.area_clear",
};

export const STATUS_LABEL: Record<MachineStatus, MessageKey> = {
  pass: "status.pass",
  attention: "status.attention",
  fail: "status.fail",
};

export const PHASE_LABEL: Record<MachinePhase, MessageKey> = {
  pre_start: "phase.pre_start",
  shutdown: "phase.shutdown",
};

export const STEP_LABEL: Record<StepId, MessageKey> = {
  preStart: "operator.step.preStart",
  batches: "operator.step.batches",
  summary: "operator.step.summary",
  shutdown: "operator.step.shutdown",
};

export const COMPANY_STEP_LABEL: Record<CompanyStepId, MessageKey> = {
  preStart: "company.step.preStart",
  s1Batches: "company.step.s1Batches",
  s1Summary: "company.step.s1Summary",
  s2Batches: "company.step.s2Batches",
  s2Summary: "company.step.s2Summary",
  s3Batches: "company.step.s3Batches",
  s3Summary: "company.step.s3Summary",
  shutdown: "company.step.shutdown",
};
