import type { AttendanceDto, BatchDto, DayPayload, MachineCheckDto, MachineStatus, SummaryDto } from "./types";

export type StepId = "preStart" | "batches" | "summary" | "shutdown";

export function stepsForShift(shift: number): StepId[] {
  if (shift === 1) return ["preStart", "batches", "summary"];
  if (shift === 3) return ["batches", "summary", "shutdown"];
  return ["batches", "summary"];
}

export function stepDone(id: StepId, input: {
  attendance: AttendanceDto | null;
  preStart: MachineCheckDto | null;
  shutdown: MachineCheckDto | null;
  batches: BatchDto[];
  summary: SummaryDto | null;
}) {
  switch (id) {
    case "preStart":
      return Boolean(input.preStart);
    case "batches":
      return input.batches.length > 0 || Boolean(input.summary);
    case "summary":
      return Boolean(input.summary);
    case "shutdown":
      return Boolean(input.shutdown);
  }
}

export type CompanyStepId =
  | "preStart"
  | "s1Batches"
  | "s1Summary"
  | "s2Batches"
  | "s2Summary"
  | "s3Batches"
  | "s3Summary"
  | "shutdown";

export type CompanyStep = {
  id: CompanyStepId;
  done: boolean;
  state: "done" | "open" | "waiting";
  time: string | null;
  person: string | null;
  count: number | null;
  status: MachineStatus | null;
};

function byShift<T extends { shift: number }>(rows: T[], shift: number) {
  return rows.filter((row) => row.shift === shift);
}

export function companySequence(day: DayPayload): CompanyStep[] {
  const pre = day.machineChecks.find((row) => row.phase === "pre_start") ?? null;
  const shut = day.machineChecks.find((row) => row.phase === "shutdown") ?? null;
  const b1 = byShift(day.batches, 1);
  const b2 = byShift(day.batches, 2);
  const b3 = byShift(day.batches, 3);
  const sum1 = day.summaries.find((row) => row.shift === 1) ?? null;
  const sum2 = day.summaries.find((row) => row.shift === 2) ?? null;
  const sum3 = day.summaries.find((row) => row.shift === 3) ?? null;

  const raw: Omit<CompanyStep, "state">[] = [
    { id: "preStart", done: Boolean(pre), time: pre?.createdAt ?? null, person: pre?.operatorName ?? null, count: null, status: pre?.status ?? null },
    { id: "s1Batches", done: b1.length > 0 || Boolean(sum1), time: b1[0]?.createdAt ?? null, person: null, count: b1.length, status: null },
    { id: "s1Summary", done: Boolean(sum1), time: sum1?.createdAt ?? null, person: sum1?.operatorName ?? null, count: sum1?.totalCylinders ?? null, status: null },
    { id: "s2Batches", done: b2.length > 0 || Boolean(sum2), time: b2[0]?.createdAt ?? null, person: null, count: b2.length, status: null },
    { id: "s2Summary", done: Boolean(sum2), time: sum2?.createdAt ?? null, person: sum2?.operatorName ?? null, count: sum2?.totalCylinders ?? null, status: null },
    { id: "s3Batches", done: b3.length > 0 || Boolean(sum3), time: b3[0]?.createdAt ?? null, person: null, count: b3.length, status: null },
    { id: "s3Summary", done: Boolean(sum3), time: sum3?.createdAt ?? null, person: sum3?.operatorName ?? null, count: sum3?.totalCylinders ?? null, status: null },
    { id: "shutdown", done: Boolean(shut), time: shut?.createdAt ?? null, person: shut?.operatorName ?? null, count: null, status: shut?.status ?? null },
  ];

  let opened = false;
  return raw.map((step) => {
    let state: CompanyStep["state"] = "waiting";
    if (step.done) state = "done";
    else if (!opened) {
      state = "open";
      opened = true;
    }
    return { ...step, state };
  });
}
