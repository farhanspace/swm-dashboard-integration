import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { todayJakarta } from "../lib/dates";

const prisma = new PrismaClient();

function at(date: string, hour: number, minute: number) {
  return new Date(
    `${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+07:00`,
  );
}

function daysAgo(n: number) {
  const today = todayJakarta();
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - n);
  return date.toISOString().slice(0, 10);
}

const checksOk = {
  pressure_gauge: true,
  leak_test: true,
  hoses: true,
  valves: true,
  emergency_stop: true,
  area_clear: true,
};

function sheet(title: string, lines: string[]) {
  const body = lines
    .map(
      (line, index) =>
        `<text x="48" y="${132 + index * 36}" font-family="IBM Plex Sans, sans-serif" font-size="18" fill="#1c1915">${line
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")}</text>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
  <rect width="960" height="640" fill="#f4f0e6"/>
  <rect x="24" y="24" width="912" height="592" fill="none" stroke="#1c1915" stroke-width="2"/>
  <rect x="24" y="24" width="8" height="592" fill="#b4532a"/>
  <text x="48" y="78" font-family="IBM Plex Sans, sans-serif" font-size="28" fill="#1c1915">${title}</text>
  <text x="48" y="104" font-family="IBM Plex Sans, sans-serif" font-size="13" fill="#6b645b">SWM Fill log · sample sheet</text>
  ${body}
</svg>`;
}

function writeSheets() {
  const dir = path.join(process.cwd(), "storage", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  const files: Record<string, string> = {
    "seed-prestart.svg": sheet("Pre-start", ["Gauge steady", "No leak at manifold", "Area clear"]),
    "seed-attention.svg": sheet("Pre-start · attention", ["Left hose worn", "Replaced before filling"]),
    "seed-shutdown.svg": sheet("Shutdown", ["Manifold depressurised", "Valves closed"]),
    "seed-o2.svg": sheet("Oxygen batch", ["Three cylinders", "150 bar", "Seals clean"]),
    "seed-n2o.svg": sheet("Nitrous oxide batch", ["Three cylinders", "Valve dry", "No hiss at neck"]),
    "seed-air.svg": sheet("Medical air batch", ["Three cylinders", "Connections seated"]),
    "seed-summary.svg": sheet("Shift summary", ["Batch count attached", "Rack returned to cage"]),
  };
  for (const [name, svg] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), svg, "utf8");
  }
}

async function writeContractPdf() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const lines: [string, number][] = [
    ["Perjanjian pasokan gas medis", 18],
    ["", 12],
    ["Pihak perusahaan: SWM", 12],
    ["Pihak rumah sakit: RSUD Harapan Sentosa", 12],
    ["", 12],
    ["SWM memasok tabung oksigen, dinitrogen oksida, dan udara medis", 12],
    ["sesuai catatan pengisian yang diverifikasi rumah sakit.", 12],
    ["Rumah sakit menandatangani PDF ini sebagai persetujuan.", 12],
  ];
  let y = 760;
  for (const [text, size] of lines) {
    if (text) page.drawText(text, { x: 48, y, size, font, color: rgb(0.16, 0.13, 0.1) });
    y -= size + 8;
  }
  const dir = path.join(process.cwd(), "storage", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "seed-contract.pdf"), await pdf.save());
}

async function main() {
  writeSheets();
  await writeContractPdf();
  await prisma.supplyContract.deleteMany();
  await prisma.warningDismissal.deleteMany();
  await prisma.oxygenTarget.deleteMany();
  await prisma.monthValidation.deleteMany();
  await prisma.machineReport.deleteMany();
  await prisma.fillReport.deleteMany();
  await prisma.verificationEvent.deleteMany();
  await prisma.ledgerLine.deleteMany();
  await prisma.shiftSummary.deleteMany();
  await prisma.fillingBatch.deleteMany();
  await prisma.machineCheck.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("1234", 10);
  const rina = await prisma.user.create({
    data: {
      name: "Rina Hartono",
      email: "rina@swm.local",
      username: "rina",
      passwordHash,
      role: "operator",
      shiftAssignment: 1,
      station: "Manifold O2 · Jalur 2",
    },
  });
  const budi = await prisma.user.create({
    data: {
      name: "Budi Santoso",
      email: "budi@swm.local",
      username: "budi",
      passwordHash,
      role: "operator",
      shiftAssignment: 2,
      station: "Manifold O2 · Jalur 2",
    },
  });
  const sari = await prisma.user.create({
    data: {
      name: "Sari Wijaya",
      email: "sari@rsud.local",
      username: "sari",
      passwordHash,
      role: "hospital_management",
      hospitalName: "RSUD Harapan Sentosa",
    },
  });
  await prisma.supplyContract.create({
    data: {
      hospitalId: sari.id,
      month: todayJakarta().slice(0, 7),
      title: "Perjanjian pasokan gas medis",
      sourcePdf: "seed-contract.pdf",
      body: `Pihak perusahaan: SWM
Pihak rumah sakit: RSUD Harapan Sentosa

SWM memasok tabung oksigen, dinitrogen oksida, dan udara medis sesuai catatan pengisian yang diverifikasi rumah sakit. Rumah sakit menerima tabung yang sudah diverifikasi dan menandatangani perjanjian ini sebagai persetujuan atas pasokan tersebut.

Perjanjian ini mengikuti catatan pada log pengisian SWM. Jika perusahaan mengubah isi perjanjian, tanda tangan sebelumnya tidak berlaku dan rumah sakit menandatangani kembali.

Tanda tangan manajemen rumah sakit dibuat pada halaman ini.`,
    },
  });
  const agus = await prisma.user.create({
    data: {
      name: "Agus Pratama",
      email: "agus@swm.local",
      username: "agus",
      passwordHash,
      role: "company",
      station: "SWM Plant",
    },
  });
  await prisma.user.create({
    data: {
      name: "Maya Lestari",
      email: "maya@swm.local",
      username: "maya",
      passwordHash,
      role: "admin",
    },
  });
  await prisma.user.create({
    data: {
      name: "Joko Susanto",
      email: "joko@swm.local",
      username: "joko",
      passwordHash,
      role: "operator",
      shiftAssignment: 1,
      station: "Manifold O2 · Jalur 2",
      active: false,
    },
  });

  async function clock(
    userId: string,
    date: string,
    shift: number,
    inn: [number, number],
    out: [number, number] | null,
  ) {
    await prisma.attendance.create({
      data: {
        userId,
        workDate: date,
        shift,
        clockInAt: at(date, inn[0], inn[1]),
        clockOutAt: out ? at(date, out[0], out[1]) : null,
      },
    });
  }

  async function machine(
    date: string,
    phase: "pre_start" | "shutdown",
    shift: number,
    operatorId: string,
    status: "pass" | "attention" | "fail",
    hour: number,
    minute: number,
    notes: string | null,
    photo: string,
  ) {
    await prisma.machineCheck.create({
      data: {
        workDate: date,
        phase,
        shift,
        operatorId,
        status,
        checklist: JSON.stringify(
          status === "attention" ? { ...checksOk, hoses: false } : checksOk,
        ),
        notes,
        photoUrl: `/api/files/${photo}`,
        photoName: photo,
        createdAt: at(date, hour, minute),
      },
    });
  }

  async function batch(input: {
    date: string;
    shift: number;
    n: number;
    gas: string;
    serials: string[];
    bar: number;
    operatorId: string;
    hour: number;
    minute: number;
    photo: string;
    notes?: string;
    verified?: boolean;
    operatorValidated?: boolean;
    vNote?: string;
    vHour?: number;
    vMinute?: number;
  }) {
    const row = await prisma.fillingBatch.create({
      data: {
        workDate: input.date,
        shift: input.shift,
        batchNumber: input.n,
        gasType: input.gas,
        serials: JSON.stringify(input.serials),
        pressureBar: input.bar,
        cylinderCount: 3,
        notes: input.notes ?? null,
        photoUrl: `/api/files/${input.photo}`,
        photoName: input.photo,
        operatorId: input.operatorId,
        operatorValidated: input.operatorValidated !== false,
        operatorValidatedAt: input.operatorValidated === false ? null : at(input.date, input.hour, input.minute + 5),
        createdAt: at(input.date, input.hour, input.minute),
        verified: Boolean(input.verified),
        verifiedById: input.verified ? sari.id : null,
        verifiedAt: input.verified ? at(input.date, input.vHour ?? input.hour, input.vMinute ?? input.minute + 20) : null,
        verificationNote: input.verified ? input.vNote ?? null : null,
      },
    });
    if (input.verified) {
      await prisma.verificationEvent.create({
        data: {
          targetType: "batch",
          targetId: row.id,
          action: "verified",
          userId: sari.id,
          note: input.vNote ?? null,
          createdAt: at(input.date, input.vHour ?? input.hour, input.vMinute ?? input.minute + 20),
        },
      });
    }
  }

  async function summary(input: {
    date: string;
    shift: number;
    operatorId: string;
    batches: number;
    hour: number;
    minute: number;
    notes: string;
    verified?: boolean;
    vNote?: string;
  }) {
    const row = await prisma.shiftSummary.create({
      data: {
        workDate: input.date,
        shift: input.shift,
        totalBatches: input.batches,
        totalCylinders: input.batches * 3,
        notes: input.notes,
        photoUrl: "/api/files/seed-summary.svg",
        photoName: "seed-summary.svg",
        operatorId: input.operatorId,
        createdAt: at(input.date, input.hour, input.minute),
        verified: Boolean(input.verified),
        verifiedById: input.verified ? sari.id : null,
        verifiedAt: input.verified ? at(input.date, input.hour, input.minute + 15) : null,
        verificationNote: input.verified ? input.vNote ?? null : null,
      },
    });
    if (input.verified) {
      await prisma.verificationEvent.create({
        data: {
          targetType: "summary",
          targetId: row.id,
          action: "verified",
          userId: sari.id,
          note: input.vNote ?? null,
          createdAt: at(input.date, input.hour, input.minute + 15),
        },
      });
    }
  }

  const older = daysAgo(2);
  const yesterday = daysAgo(1);
  const today = daysAgo(0);

  await clock(rina.id, older, 1, [7, 2], [14, 8]);
  await machine(older, "pre_start", 1, rina.id, "attention", 7, 8, "Selang manifold kiri aus. Diganti sebelum pengisian dilanjutkan.", "seed-attention.svg");
  await batch({ date: older, shift: 1, n: 1, gas: "oxygen", serials: ["O2-4401", "O2-4402", "O2-4403"], bar: 150, operatorId: rina.id, hour: 8, minute: 10, photo: "seed-o2.svg", verified: true, vNote: "Tekanan dan segel sesuai.", vHour: 9, vMinute: 5 });
  await batch({ date: older, shift: 1, n: 2, gas: "medical_air", serials: ["MA-2201", "MA-2202", "MA-2203"], bar: 150, operatorId: rina.id, hour: 10, minute: 40, photo: "seed-air.svg", verified: true, vNote: "Seri terbaca jelas.", vHour: 11, vMinute: 20 });
  await summary({ date: older, shift: 1, operatorId: rina.id, batches: 2, hour: 13, minute: 40, notes: "Dua batch setelah penggantian selang.", verified: true, vNote: "Ringkasan sesuai jumlah tabung." });
  await clock(budi.id, older, 2, [14, 16], [21, 50]);
  await batch({ date: older, shift: 2, n: 1, gas: "oxygen", serials: ["O2-4408", "O2-4409", "O2-4410"], bar: 149, operatorId: budi.id, hour: 15, minute: 20, photo: "seed-o2.svg", verified: true, vNote: "Laik.", vHour: 16, vMinute: 0 });
  await batch({ date: older, shift: 2, n: 2, gas: "nitrous", serials: ["N2O-118", "N2O-119", "N2O-120"], bar: 50, operatorId: budi.id, hour: 17, minute: 45, photo: "seed-n2o.svg", notes: "Katup kering, tidak ada desis." });
  await summary({ date: older, shift: 2, operatorId: budi.id, batches: 2, hour: 21, minute: 10, notes: "Sif 2 selesai. Satu batch N2O masih menunggu RS." });
  await machine(older, "shutdown", 2, budi.id, "pass", 21, 40, null, "seed-shutdown.svg");

  await clock(rina.id, yesterday, 1, [6, 58], [14, 4]);
  await machine(yesterday, "pre_start", 1, rina.id, "pass", 7, 3, null, "seed-prestart.svg");
  await batch({ date: yesterday, shift: 1, n: 1, gas: "oxygen", serials: ["O2-4418", "O2-4419", "O2-4420"], bar: 150, operatorId: rina.id, hour: 7, minute: 40, photo: "seed-o2.svg", verified: true, vNote: "Tekanan 150 bar, segel leher bersih.", vHour: 8, vMinute: 15 });
  await batch({ date: yesterday, shift: 1, n: 2, gas: "oxygen", serials: ["O2-4421", "O2-4422", "O2-4423"], bar: 150, operatorId: rina.id, hour: 9, minute: 5, photo: "seed-o2.svg", verified: true, vNote: "Sesuai.", vHour: 9, vMinute: 40 });
  await batch({ date: yesterday, shift: 1, n: 3, gas: "nitrous", serials: ["N2O-131", "N2O-132", "N2O-133"], bar: 48, operatorId: rina.id, hour: 10, minute: 50, photo: "seed-n2o.svg", verified: true, vNote: "N2O laik kirim.", vHour: 11, vMinute: 30 });
  await batch({ date: yesterday, shift: 1, n: 4, gas: "co2", serials: ["CO2-077", "CO2-078", "CO2-079"], bar: 57, operatorId: rina.id, hour: 12, minute: 15, photo: "seed-air.svg", notes: "Label CO2 diganti yang pudar." });
  await summary({ date: yesterday, shift: 1, operatorId: rina.id, batches: 4, hour: 13, minute: 35, notes: "Empat batch. Satu CO2 belum diverifikasi RS.", verified: true, vNote: "Jumlah tabung cocok dengan lembar isi." });
  await clock(budi.id, yesterday, 2, [14, 12], [21, 58]);
  await batch({ date: yesterday, shift: 2, n: 1, gas: "oxygen", serials: ["O2-4430", "O2-4431", "O2-4432"], bar: 151, operatorId: budi.id, hour: 15, minute: 5, photo: "seed-o2.svg", verified: true, vNote: "Laik.", vHour: 15, vMinute: 40 });
  await batch({ date: yesterday, shift: 2, n: 2, gas: "medical_air", serials: ["MA-2210", "MA-2211", "MA-2212"], bar: 148, operatorId: budi.id, hour: 17, minute: 10, photo: "seed-air.svg", verified: true, vNote: "Udara medis sesuai.", vHour: 17, vMinute: 45 });
  await batch({ date: yesterday, shift: 2, n: 3, gas: "oxygen", serials: ["O2-4433", "O2-4434", "O2-4435"], bar: 150, operatorId: budi.id, hour: 19, minute: 20, photo: "seed-o2.svg" });
  await summary({ date: yesterday, shift: 2, operatorId: budi.id, batches: 3, hour: 21, minute: 20, notes: "Tiga batch Sif 2. Batch terakhir belum dicentang RS.", verified: true, vNote: "Ringkasan diterima, satu batch masih terbuka." });
  await machine(yesterday, "shutdown", 2, budi.id, "pass", 21, 48, null, "seed-shutdown.svg");

  await clock(rina.id, today, 1, [6, 55], null);
  await machine(today, "pre_start", 1, rina.id, "pass", 7, 1, null, "seed-prestart.svg");
  await batch({ date: today, shift: 1, n: 1, gas: "oxygen", serials: ["O2-4501", "O2-4502", "O2-4503"], bar: 150, operatorId: rina.id, hour: 7, minute: 36, photo: "seed-o2.svg", notes: "Tekanan stabil.", verified: true, vNote: "Diverifikasi pagi ini.", vHour: 8, vMinute: 5 });
  await batch({ date: today, shift: 1, n: 2, gas: "nitrous", serials: ["N2O-141", "N2O-142", "N2O-143"], bar: 49, operatorId: rina.id, hour: 9, minute: 12, photo: "seed-n2o.svg", notes: "Menunggu cek RS.", operatorValidated: false });

  const books = [
    ["Setoran modal awal", 250_000_000, "cash", "capital"],
    ["Pendapatan pengisian bulan ini", 18_600_000, "receivable", "revenue"],
    ["Pembelian gas", 7_400_000, "cogs", "cash"],
    ["Beban operasi stasiun", 2_150_000, "expense", "cash"],
    ["Pelunasan piutang RS", 12_000_000, "cash", "receivable"],
  ] as const;
  for (const [memo, amount, debit, credit] of books) {
    const pairId = crypto.randomUUID();
    await prisma.ledgerLine.createMany({
      data: [
        { pairId, workDate: today, account: debit, direction: "debit", amount, memo, createdById: agus.id },
        { pairId, workDate: today, account: credit, direction: "credit", amount, memo, createdById: agus.id },
      ],
    });
  }

  await prisma.oxygenTarget.create({ data: { month: today.slice(0, 7), cylinders: 10 } });
  const month = today.slice(0, 7);
  const judgedThrough = daysAgo(2);
  for (let day = 1; day <= Number(judgedThrough.slice(8)); day += 1) {
    const workDate = `${month}-${String(day).padStart(2, "0")}`;
    if (!workDate.startsWith(month) || workDate > judgedThrough) continue;
    const short = workDate === older;
    await prisma.fillReport.create({
      data: {
        workDate,
        startTime: "07:10",
        endTime: "11:40",
        cylinders6: short ? 2 : 5,
        cylinders1: short ? 4 : 5,
        shift: 1,
        notes: short
          ? "Pengisian oksigen sif pagi. Jumlah di bawah target harian."
          : "Pengisian oksigen memenuhi target harian.",
        operatorId: rina.id,
        createdAt: at(workDate, 11, 40),
      },
    });
  }
  await prisma.machineReport.create({
    data: {
      workDate: today,
      compressorHours: 860,
      fillerHours: 910,
      compressorPhotoUrl: "/api/files/seed-prestart.svg",
      compressorPhotoName: "seed-prestart.svg",
      generatorPhotoUrl: "/api/files/seed-o2.svg",
      generatorPhotoName: "seed-o2.svg",
      fillerPhotoUrl: "/api/files/seed-air.svg",
      fillerPhotoName: "seed-air.svg",
      meterPhotoUrl: "/api/files/seed-shutdown.svg",
      meterPhotoName: "seed-shutdown.svg",
      notes: "Kompresor dan filling machine mendekati servis 1000 jam.",
      operatorId: rina.id,
    },
  });

  console.log(`Seeded ${older}, ${yesterday}, and today ${today}.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
