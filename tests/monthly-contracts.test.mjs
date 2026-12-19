import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { PDFDocument } from "pdf-lib";
import { createCanvas } from "@napi-rs/canvas";
import "tsx/cjs";

test("legacy contracts retain their files and use the signing or last edit month in Jakarta", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE User (id TEXT PRIMARY KEY);
    INSERT INTO User VALUES ('a'), ('b');
    CREATE TABLE SupplyContract (
      id TEXT PRIMARY KEY, hospitalId TEXT UNIQUE, title TEXT, body TEXT, signatureFile TEXT,
      signedAt DATETIME, signedById TEXT, updatedAt DATETIME, signedPdf TEXT, sourcePdf TEXT
    );
    INSERT INTO SupplyContract VALUES
      ('1', 'a', 'signed', 'text', 'a.png', ${Date.parse("2025-12-31T18:00:00Z")}, 'a',
       '2026-02-01T00:00:00Z', 'signed.pdf', 'a.pdf'),
      ('2', 'b', 'open', 'text', NULL, NULL, NULL, '2026-02-28T17:00:00Z', NULL, 'b.pdf');
  `);
  const upgrade = readFileSync(new URL("../prisma/monthly-contracts.sql", import.meta.url), "utf8");
  db.exec(upgrade);
  const rows = db.prepare("SELECT * FROM SupplyContract ORDER BY id").all();
  assert.deepEqual(rows.map((row) => row.month), ["2026-01", "2026-03"]);
  assert.equal(rows[0].signedPdf, "signed.pdf");
  assert.equal(rows[0].sourcePdf, "a.pdf");
  assert.equal(rows[0].signatureFile, "a.png");
  assert.throws(() => db.exec(upgrade), /duplicate column/);
  db.close();
});

test("upload, signing, redraw and replacement are isolated by hospital and month", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "swm-contracts-"));
  const path = join(dir, "test.db");
  const db = new DatabaseSync(path);
  db.exec(readFileSync(new URL("../cloudflare/app-schema.sql", import.meta.url), "utf8"));
  db.close();
  const prisma = new PrismaClient({ datasourceUrl: `file:${path.replaceAll("\\", "/")}` });
  t.after(async () => {
    await prisma.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  });
  for (const id of ["a", "b"]) {
    await prisma.user.create({ data: { id, name: id, role: "hospital_management", email: `${id}@test.local`, passwordHash: "" } });
  }

  // Run real handlers and PDF stamping without touching the dev database, sessions or uploads.
  const require = createRequire(import.meta.url);
  const files = new Map();
  let hospital = "a";
  let companyView = false;
  require.cache[require.resolve("../lib/prisma.ts")] = { exports: { prisma } };
  require.cache[require.resolve("../lib/auth.ts")] = { exports: {
    requireUser: async (roles) => roles.includes("hospital_management") && !companyView
      ? { id: hospital, name: hospital, role: "hospital_management" }
      : { id: "company", role: "company" },
  } };
  require.cache[require.resolve("../lib/uploads.ts")] = { exports: {
    readUpload: (name) => files.get(name),
    writeUpload: (name, bytes) => files.set(name, bytes),
    removeUpload: (name) => files.delete(name),
  } };
  const contract = require("../app/api/contract/route.ts");
  const pdf = require("../app/api/contract/pdf/route.ts");
  const sign = require("../app/api/contract/sign/route.ts");
  const url = "http://localhost/api/contract";
  const read = async (month) => {
    const response = await contract.GET(new Request(`${url}?month=${month}`));
    assert.equal(response.status, 200);
    return (await response.json()).contract;
  };
  const document = await PDFDocument.create();
  document.addPage();
  const file = new File([await document.save()], "contract.pdf", { type: "application/pdf" });
  async function upload(month) {
    const form = new FormData();
    form.set("hospitalId", hospital);
    form.set("month", month);
    form.set("title", month);
    form.set("file", file);
    const response = await pdf.POST(new Request(`${url}/pdf`, { method: "POST", body: form }));
    assert.equal(response.status, 200);
  }
  const canvas = createCanvas(480, 200);
  canvas.getContext("2d").fillText("Test only", 20, 40);
  const png = canvas.toDataURL("image/png");
  const stamp = (month) => sign.POST(new Request(`${url}/sign`, { method: "POST", body: JSON.stringify({ month, png }) }));
  const first = "2026-12";
  const second = "2027-01";
  await upload(first);
  assert.equal((await stamp(first)).status, 200);
  const original = await read(first);
  assert.ok(original.signedPdfUrl);
  assert.equal(await read(second), null);
  assert.equal((await stamp(second)).status, 404);
  await upload(second);
  assert.equal((await read(second)).signedAt, null);
  assert.equal((await stamp(second)).status, 200);
  assert.equal((await sign.DELETE(new Request(`${url}/sign?month=${second}`, { method: "DELETE" }))).status, 200);
  assert.equal((await read(second)).signedPdfUrl, null);
  assert.equal((await stamp(second)).status, 200);
  await upload(second);
  assert.equal((await read(second)).signedPdfUrl, null);
  const body = JSON.stringify({ hospitalId: hospital, month: second, title: "Edit", body: "Updated" });
  assert.equal((await contract.PUT(new Request(url, { method: "PUT", body }))).status, 200);
  assert.equal((await read(second)).title, "Edit");
  assert.deepEqual(await read(first), original);
  for (const link of [original.sourceUrl, original.signatureUrl, original.signedPdfUrl]) {
    assert.ok(files.has(link.split("/").pop()));
  }
  hospital = "b";
  assert.equal(await read(first), null);
  await upload(first);
  assert.equal((await read(first)).signedPdfUrl, null);
  assert.equal((await contract.GET(new Request(`${url}?month=2026-13`))).status, 400);
  assert.equal((await stamp(undefined)).status, 400);
  assert.equal((await sign.DELETE(new Request(`${url}/sign`, { method: "DELETE" }))).status, 400);
  companyView = true;
  const result = await contract.GET(new Request(`${url}?month=${second}`));
  const { contracts } = await result.json();
  assert.equal(contracts.length, 1);
  assert.equal(contracts[0].month, second);
  assert.equal(contracts[0].hospitalId, "a");
});
