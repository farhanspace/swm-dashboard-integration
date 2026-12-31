import type { User } from "@prisma/client";
import { prisma } from "./prisma";
import { isWorkDate, todayJakarta } from "./dates";
import { ApiError } from "./errors";
import { parseChecklist } from "./ops";
import type {
  AttendanceDto,
  BatchDto,
  DayPayload,
  EventDto,
  GasType,
  MachineCheckDto,
  MachinePhase,
  MachineStatus,
  Role,
  SummaryDto,
} from "./types";

function nameOf(map: Map<string, string>, id: string | null | undefined) {
  if (!id) return null;
  return map.get(id) ?? "—";
}

export async function loadDay(user: User, requested?: string | null): Promise<DayPayload> {
  const today = todayJakarta();
  if (requested && !isWorkDate(requested)) throw new ApiError(400, "VALIDATION");
  const date = requested && isWorkDate(requested) ? requested : today;

  const [attendanceRows, checkRows, batchRows, summaryRows, people] = await Promise.all([
    prisma.attendance.findMany({
      where: { workDate: date },
      include: { user: true },
      orderBy: [{ shift: "asc" }, { clockInAt: "asc" }],
    }),
    prisma.machineCheck.findMany({
      where: { workDate: date },
      include: { operator: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.fillingBatch.findMany({
      where: { workDate: date },
      include: { operator: true },
      orderBy: [{ shift: "asc" }, { batchNumber: "asc" }],
    }),
    prisma.shiftSummary.findMany({
      where: { workDate: date },
      include: { operator: true },
      orderBy: { shift: "asc" },
    }),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);

  const names = new Map(people.map((person) => [person.id, person.name]));

  let attendance: AttendanceDto[] = attendanceRows.map((row) => ({
    id: row.id,
    workDate: row.workDate,
    shift: row.shift,
    clockInAt: row.clockInAt.toISOString(),
    clockOutAt: row.clockOutAt?.toISOString() ?? null,
    note: row.note,
    operatorId: row.userId,
    operatorName: row.user.name,
    station: row.user.station,
  }));

  let machineChecks: MachineCheckDto[] = checkRows.map((row) => ({
    id: row.id,
    workDate: row.workDate,
    phase: row.phase as MachinePhase,
    shift: row.shift,
    status: row.status as MachineStatus,
    checklist: parseChecklist(row.checklist),
    notes: row.notes,
    photoUrl: row.photoUrl,
    photoName: row.photoName,
    operatorId: row.operatorId,
    operatorName: row.operator.name,
    createdAt: row.createdAt.toISOString(),
  }));

  let batches: BatchDto[] = batchRows.map((row) => ({
    id: row.id,
    workDate: row.workDate,
    shift: row.shift,
    batchNumber: row.batchNumber,
    gasType: row.gasType as GasType,
    serials: JSON.parse(row.serials) as string[],
    pressureBar: row.pressureBar,
    cylinderCount: row.cylinderCount,
    notes: row.notes,
    photoUrl: row.photoUrl,
    photoName: row.photoName,
    operatorId: row.operatorId,
    operatorName: row.operator.name,
    createdAt: row.createdAt.toISOString(),
    operatorValidated: row.operatorValidated,
    operatorValidatedAt: row.operatorValidatedAt?.toISOString() ?? null,
    verified: row.verified,
    verifiedByName: nameOf(names, row.verifiedById),
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    verificationNote: row.verificationNote,
  }));

  let summaries: SummaryDto[] = summaryRows.map((row) => ({
    id: row.id,
    workDate: row.workDate,
    shift: row.shift,
    totalBatches: row.totalBatches,
    totalCylinders: row.totalCylinders,
    notes: row.notes,
    photoUrl: row.photoUrl,
    photoName: row.photoName,
    operatorId: row.operatorId,
    operatorName: row.operator.name,
    createdAt: row.createdAt.toISOString(),
    verified: row.verified,
    verifiedByName: nameOf(names, row.verifiedById),
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    verificationNote: row.verificationNote,
  }));

  const preStart = machineChecks.find((row) => row.phase === "pre_start") ?? null;
  let preStartContext: MachineCheckDto | null = null;
  const role = user.role as Role;

  if (role === "hospital_management") {
    attendance = [];
    machineChecks = [];
  } else if (role === "operator") {
    const shift = user.shiftAssignment;
    attendance = attendance.filter((row) => row.operatorId === user.id);
    batches = batches.filter((row) => row.shift === shift);
    summaries = summaries.filter((row) => row.shift === shift);
    machineChecks = machineChecks.filter((row) =>
      shift === 1 ? row.phase === "pre_start" : shift === 3 ? row.phase === "shutdown" : false,
    );
    preStartContext = shift === 1 ? null : preStart;
  }

  const ids = [...batches.map((row) => row.id), ...summaries.map((row) => row.id)];
  const eventRows = ids.length
    ? await prisma.verificationEvent.findMany({
        where: { targetId: { in: ids } },
        include: { user: true },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const events: EventDto[] = eventRows.map((row) => ({
    id: row.id,
    targetType: row.targetType === "summary" ? "summary" : "batch",
    targetId: row.targetId,
    action: row.action === "revoked" ? "revoked" : "verified",
    actorName: row.user.name,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    today,
    date,
    permissions: {
      log: role === "operator" && (user.shiftAssignment === 1 || user.shiftAssignment === 2 || user.shiftAssignment === 3) && date === today,
      verify: role === "hospital_management",
    },
    needsShift: role === "operator" && user.shiftAssignment !== 1 && user.shiftAssignment !== 2 && user.shiftAssignment !== 3,
    attendance,
    machineChecks,
    batches,
    summaries,
    events,
    preStartContext,
  };
}
