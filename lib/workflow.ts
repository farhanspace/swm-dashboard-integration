import type { AttendanceDto, BatchDto, DayPayload, MachineCheckDto, MachineStatus, SummaryDto } from "./types";

export type StepId = "clockIn" | "preStart" | "batches" | "summary" | "shutdown" | "clockOut";

export function stepsForShift(shift: number): StepId[] {
  return shift === 1
    ? ["clockIn", "preStart", "batches", "summary", "clockOut"]
    : ["clockIn", "batches", "summary", "shutdown", "clockOut"];
}

export function stepDone(id: StepId, input: {
  attendance: AttendanceDto | null;
  preStart: MachineCheckDto | null;
  shutdown: MachineCheckDto | null;
  batches: BatchDto[];
  summary: SummaryDto | null;
}) {
  switch (id) {
    case "clockIn":
      return Boolean(input.attendance?.clockInAt);
    case "preStart":
      return Boolean(input.preStart);
    case "batches":
      return input.batches.length > 0 || Boolean(input.summary);
    case "summary":
      return Boolean(input.summary);
    case "shutdown":
      return Boolean(input.shutdown);
    case "clockOut":
      return Boolean(input.attendance?.clockOutAt);
  }
}

export type CompanyStepId =
  | "s1In"
  | "preStart"
  | "s1Batches"
  | "s1Summary"
  | "s1Out"
  | "s2In"
  | "s2Batches"
  | "s2Summary"
  | "shutdown"
  | "s2Out";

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
  const s1 = byShift(day.attendance, 1);
  const s2 = byShift(day.attendance, 2);
  const pre = day.machineChecks.find((row) => row.phase === "pre_start") ?? null;
  const shut = day.machineChecks.find((row) => row.phase === "shutdown") ?? null;
  const b1 = byShift(day.batches, 1);
  const b2 = byShift(day.batches, 2);
  const sum1 = day.summaries.find((row) => row.shift === 1) ?? null;
  const sum2 = day.summaries.find((row) => row.shift === 2) ?? null;

  const earliestIn = (rows: AttendanceDto[]) =>
    rows.length ? [...rows].sort((a, b) => a.clockInAt.localeCompare(b.clockInAt))[0] : null;
  const latestOut = (rows: AttendanceDto[]) => {
    const closed = rows.filter((row) => row.clockOutAt);
    if (!closed.length || closed.length !== rows.length) return null;
    return [...closed].sort((a, b) => String(a.clockOutAt).localeCompare(String(b.clockOutAt))).at(-1) ?? null;
  };

  const in1 = earliestIn(s1);
  const out1 = latestOut(s1);
  const in2 = earliestIn(s2);
  const out2 = latestOut(s2);

  const raw: Omit<CompanyStep, "state">[] = [
    { id: "s1In", done: Boolean(in1), time: in1?.clockInAt ?? null, person: in1?.operatorName ?? null, count: null, status: null },
    { id: "preStart", done: Boolean(pre), time: pre?.createdAt ?? null, person: pre?.operatorName ?? null, count: null, status: pre?.status ?? null },
    { id: "s1Batches", done: b1.length > 0 || Boolean(sum1), time: b1[0]?.createdAt ?? null, person: null, count: b1.length, status: null },
    { id: "s1Summary", done: Boolean(sum1), time: sum1?.createdAt ?? null, person: sum1?.operatorName ?? null, count: sum1?.totalCylinders ?? null, status: null },
    { id: "s1Out", done: Boolean(out1), time: out1?.clockOutAt ?? null, person: out1?.operatorName ?? null, count: null, status: null },
    { id: "s2In", done: Boolean(in2), time: in2?.clockInAt ?? null, person: in2?.operatorName ?? null, count: null, status: null },
    { id: "s2Batches", done: b2.length > 0 || Boolean(sum2), time: b2[0]?.createdAt ?? null, person: null, count: b2.length, status: null },
    { id: "s2Summary", done: Boolean(sum2), time: sum2?.createdAt ?? null, person: sum2?.operatorName ?? null, count: sum2?.totalCylinders ?? null, status: null },
    { id: "shutdown", done: Boolean(shut), time: shut?.createdAt ?? null, person: shut?.operatorName ?? null, count: null, status: shut?.status ?? null },
    { id: "s2Out", done: Boolean(out2), time: out2?.clockOutAt ?? null, person: out2?.operatorName ?? null, count: null, status: null },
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
