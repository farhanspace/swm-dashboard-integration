import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const sql = readFileSync(new URL("./monthly-contracts.sql", import.meta.url), "utf8");
const db = new DatabaseSync(new URL("./dev.db", import.meta.url));
try {
  db.exec("BEGIN IMMEDIATE");
  const columns = db.prepare("PRAGMA table_info(SupplyContract)").all();
  if (columns.some((column) => column.name === "month")) {
    console.log("Supply contracts already have a month.");
  } else {
    const before = db.prepare("SELECT * FROM SupplyContract ORDER BY id").all();
    db.exec(sql);
    const after = db.prepare("SELECT * FROM SupplyContract ORDER BY id").all();
    assert.deepEqual(after.map(({ month, ...row }) => row), before.map((row) => ({ ...row })));
    assert.equal(db.prepare("PRAGMA foreign_key_check(SupplyContract)").all().length, 0);
    console.log(`Verified ${after.length} existing contracts.`);
  }
  db.exec("COMMIT");
} finally {
  db.close();
}
