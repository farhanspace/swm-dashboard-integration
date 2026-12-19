import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { signIn } from "./local-session.mjs";

function link(html, path) {
  const tag = html.match(/<a\b[^>]*>/g)?.find((a) => a.includes(`href="${path}?`));
  assert.ok(tag, `Missing link to ${path}`);
  return tag.replaceAll("&amp;", "&");
}

test("company links open previews in new tabs, with no direct download", async () => {
  const request = await signIn("agus");
  for (const report of ["operations", "machines"]) {
    const page = await request(`/company/${report}`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(!html.includes(`href="/api/${report}/xlsx`));
    const paths = [`/preview/excel/${report}`];
    if (report === "operations") paths.push("/api/operations/pdf");
    for (const path of paths) {
      const tag = link(html, path);
      assert.match(tag, /target="_blank"/);
      assert.match(tag, /rel="noopener noreferrer"/);
      assert.match(tag, /\?from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d&lang=id"/);
      assert.doesNotMatch(tag, /download/);
    }
  }
});

test("PDF is displayed inline with a filename and still enforces its range limit", async () => {
  const request = await signIn("agus");
  const pdf = await request("/api/operations/pdf?from=2026-12-01&to=2026-12-31&lang=id");
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.match(pdf.headers.get("content-disposition"), /^inline; filename=".+\.pdf"$/);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
  assert.equal((await request("/api/operations/pdf?from=2026-01-01&to=2026-04-01")).status, 400);
});

for (const [report, lang, label] of [["operations", "id", "Unduh Excel"], ["machines", "en", "Download Excel"]]) {
  test(`${report} preview matches the manually downloaded workbook`, async () => {
    const request = await signIn("agus");
    const to = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    const from = new Date(Date.parse(to) - 30 * 86400000).toISOString().slice(0, 10);
    const query = `from=${from}&to=${to}&lang=${lang}`;
    const preview = await request(`/preview/excel/${report}?${query}`);
    assert.equal(preview.status, 200);
    assert.match(preview.headers.get("content-type"), /^text\/html/);
    assert.equal(preview.headers.get("content-disposition"), null);
    const html = await preview.text();
    const path = `/api/${report}/xlsx`;
    const tag = link(html, path);
    assert.ok(tag.includes(`href="${path}?${query}"`));
    assert.match(tag, /\bdownload\b/);
    assert.ok(html.includes(`>${label}</a>`));

    const download = await request(`${path}?${query}`);
    assert.equal(download.status, 200);
    assert.match(download.headers.get("content-disposition"), /^attachment; filename=".+\.xlsx"$/);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await download.arrayBuffer());
    const sheet = workbook.worksheets[0];
    assert.equal(sheet.getCell("A1").text, lang === "id" ? "Tanggal" : "Date");
    const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/gs)];
    assert.equal(rows.length, sheet.rowCount);
    for (const [index, row] of rows.entries()) {
      const cells = [...row[1].matchAll(/<t[hd]\b[^>]*>(.*?)<\/t[hd]>/gs)];
      assert.equal(cells.length, sheet.columnCount);
      for (const [col, cell] of cells.entries()) {
        const value = cell[1].replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"')
          .replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
        assert.equal(value, sheet.getCell(index + 1, col + 1).text);
      }
    }
  });
}

test("preview handles empty and invalid ranges and keeps operators out", async () => {
  const request = await signIn("maya");
  const path = "/preview/excel/operations";
  const empty = await request(`${path}?from=2000-01-01&to=2000-01-01`);
  assert.ok((await empty.text()).includes("Tidak ada data untuk tanggal ini"));
  for (const query of ["", "?from=2026-01-01&to=2025-01-01", "?from=2024-01-01&to=2026-01-01"]) {
    const invalid = await (await request(path + query)).text();
    assert.ok(invalid.includes("Pilih rentang tanggal"));
    assert.ok(!invalid.includes('href="/api/operations/xlsx'));
  }
  const operator = await signIn("rina");
  const denied = await operator(`${path}?from=2026-12-01&to=2026-12-31`);
  assert.equal(denied.status, 307);
  assert.equal(denied.headers.get("location"), "/operator");
});
