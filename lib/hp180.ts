export type KitCode = "A" | "B" | "C" | "D";

export const HP180_KITS: Record<KitCode, { code: KitCode; reference: string; every: number }> = {
  A: { code: "A", reference: "64.001.224", every: 1000 },
  B: { code: "B", reference: "64.001.225", every: 2000 },
  C: { code: "C", reference: "64.001.226", every: 4000 },
  D: { code: "D", reference: "64.001.227", every: 10000 },
};

export type HpPart = {
  groupId: string;
  groupEn: string;
  nameId: string;
  nameEn: string;
  qty: number;
  kits: KitCode[];
};

export const HP180_PARTS: HpPart[] = [
  { groupId: "Komponen lain", groupEn: "Other components", nameId: "Sabuk", nameEn: "Belt", qty: 2, kits: ["B", "C", "D"] },
  { groupId: "Komponen lain", groupEn: "Other components", nameId: "Filter T6 mm baja tahan karat, elemen 60 mikron", nameEn: "T6 mm stainless filter, 60 micron element", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Tahap 1", groupEn: "Stage 1", nameId: "Kit klep dan perapat tahap 1", nameEn: "1st stage valves and gaskets kit", qty: 1, kits: ["C"] },
  { groupId: "Tahap 1", groupEn: "Stage 1", nameId: "Kit piston tahap 1", nameEn: "1st stage piston kit", qty: 1, kits: ["D"] },
  { groupId: "Perkakas", groupEn: "Tool", nameId: "Alat pemasangan piston tahap 3", nameEn: "3rd stage piston insertion tool", qty: 1, kits: ["A", "B", "C", "D"] },
  { groupId: "Segmen tahap 2", groupEn: "2nd stage segments", nameId: "Cincin pemandu tahap 2", nameEn: "2nd stage guiding ring", qty: 2, kits: ["A", "B", "C", "D"] },
  { groupId: "Segmen tahap 2", groupEn: "2nd stage segments", nameId: "Cincin perapat tahap 2", nameEn: "2nd stage sealing ring", qty: 2, kits: ["A", "B", "C", "D"] },
  { groupId: "Segmen tahap 2", groupEn: "2nd stage segments", nameId: "O-ring 18,42 x 5,33", nameEn: "O-ring 18.42 x 5.33", qty: 2, kits: ["A", "B", "C", "D"] },
  { groupId: "Segmen tahap 3", groupEn: "3rd stage segments", nameId: "Cincin pemandu tahap 3", nameEn: "3rd stage guiding ring", qty: 4, kits: ["A", "B", "C", "D"] },
  { groupId: "Segmen tahap 3", groupEn: "3rd stage segments", nameId: "Cincin perapat tahap 3", nameEn: "3rd stage sealing ring", qty: 8, kits: ["A", "B", "C", "D"] },
  { groupId: "Segmen tahap 3", groupEn: "3rd stage segments", nameId: "O-ring 7,65 x 1,78", nameEn: "O-ring 7.65 x 1.78", qty: 8, kits: ["A", "B", "C", "D"] },
  { groupId: "Klep tahap 1 dan 2", groupEn: "1st and 2nd stage valves", nameId: "Klep isap A1", nameEn: "Suction valve A1", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 1 dan 2", groupEn: "1st and 2nd stage valves", nameId: "Klep buang R1", nameEn: "Discharge valve R1", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 1 dan 2", groupEn: "1st and 2nd stage valves", nameId: "O-ring 50,4 x 3,53", nameEn: "O-ring 50.4 x 3.53", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 1 dan 2", groupEn: "1st and 2nd stage valves", nameId: "O-ring 15,5 x 1,78", nameEn: "O-ring 15.5 x 1.78", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 1 dan 2", groupEn: "1st and 2nd stage valves", nameId: "O-ring 45,69 x 2,62", nameEn: "O-ring 45.69 x 2.62", qty: 2, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 3", groupEn: "3rd stage valves", nameId: "Klep isap A2", nameEn: "Suction valve A2", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 3", groupEn: "3rd stage valves", nameId: "Klep buang R2", nameEn: "Discharge valve R2", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 3", groupEn: "3rd stage valves", nameId: "O-ring 14 x 1,78", nameEn: "O-ring 14 x 1.78", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 3", groupEn: "3rd stage valves", nameId: "O-ring 24,99 x 3,53", nameEn: "O-ring 24.99 x 3.53", qty: 1, kits: ["B", "C", "D"] },
  { groupId: "Klep tahap 3", groupEn: "3rd stage valves", nameId: "O-ring 20,63 x 2,62", nameEn: "O-ring 20.63 x 2.62", qty: 2, kits: ["B", "C", "D"] },
  { groupId: "Periksa", groupEn: "Inspect", nameId: "Filter vent 72-1", nameEn: "Vent filter 72-1", qty: 1, kits: [] },
];

export function kitAt(mark: number): KitCode {
  if (mark % 10000 === 0) return "D";
  if (mark % 4000 === 0) return "C";
  if (mark % 2000 === 0) return "B";
  return "A";
}

export function serviceMark(hours: number) {
  if (hours <= 0) return 1000;
  if (hours % 1000 === 0) return hours;
  const upcoming = Math.ceil(hours / 1000) * 1000;
  const previous = upcoming - 1000;
  if (hours - previous <= 200) return previous;
  return upcoming;
}

export function serviceStatus(hours: number, mark: number) {
  const remaining = Math.round((mark - hours) * 10) / 10;
  if (remaining <= 0) return { remaining, status: "now" as const };
  if (remaining <= 200) return { remaining, status: "soon" as const };
  return { remaining, status: "later" as const };
}

export function cycleFrom(mark: number, count = 12) {
  return Array.from({ length: count }, (_, index) => {
    const at = mark + index * 1000;
    const kit = kitAt(at);
    return { mark: at, kit, reference: HP180_KITS[kit].reference };
  });
}
