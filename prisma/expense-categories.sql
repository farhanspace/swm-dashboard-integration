CREATE TABLE IF NOT EXISTS "ExpenseCategory" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "LedgerLine" ADD COLUMN "categoryId" TEXT;

CREATE INDEX IF NOT EXISTS "LedgerLine_categoryId_idx" ON "LedgerLine"("categoryId");

INSERT OR IGNORE INTO "ExpenseCategory" ("id", "name", "sortOrder") VALUES
  ('cat_gaji', 'Beban gaji', 1),
  ('cat_listrik', 'Beban listrik', 2);
