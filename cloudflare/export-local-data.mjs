import { PrismaClient } from "@prisma/client";
import fs from "fs";

const prisma = new PrismaClient();

function sqlValue(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (value instanceof Date) return `'${value.toISOString()}'`;
  return `'${String(value).replaceAll("'", "''")}'`;
}

function insert(table, rows) {
  if (!rows.length) return "";
  const columns = Object.keys(rows[0]);
  return rows
    .map((row) => {
      const values = columns.map((column) => sqlValue(row[column])).join(", ");
      return `INSERT INTO "${table}" (${columns.map((column) => `"${column}"`).join(", ")}) VALUES (${values});`;
    })
    .join("\n");
}

const tables = [
  ["User", () => prisma.user.findMany()],
  ["Attendance", () => prisma.attendance.findMany()],
  ["MachineCheck", () => prisma.machineCheck.findMany()],
  ["FillingBatch", () => prisma.fillingBatch.findMany()],
  ["ShiftSummary", () => prisma.shiftSummary.findMany()],
  ["FillReport", () => prisma.fillReport.findMany()],
  ["MachineReport", () => prisma.machineReport.findMany()],
  ["SupplyContract", () => prisma.supplyContract.findMany()],
  ["BookClose", () => prisma.bookClose.findMany()],
  ["OxygenTarget", () => prisma.oxygenTarget.findMany()],
  ["MonthValidation", () => prisma.monthValidation.findMany()],
  ["StoredFile", () => prisma.storedFile.findMany()],
  ["WarningDismissal", () => prisma.warningDismissal.findMany()],
  ["LedgerLine", () => prisma.ledgerLine.findMany()],
  ["ApiKey", () => prisma.apiKey.findMany()],
  ["MonitoredClient", () => prisma.monitoredClient.findMany()],
  ["VerificationEvent", () => prisma.verificationEvent.findMany()],
];

const chunks = [];
for (const [table, load] of tables) {
  const rows = await load();
  const sql = insert(table, rows);
  if (sql) chunks.push(sql);
  console.error(`${table}: ${rows.length}`);
}

fs.writeFileSync(new URL("./local-data.sql", import.meta.url), `${chunks.join("\n")}\n`);
await prisma.$disconnect();
