-- One-time upgrade for existing SQLite and D1 databases. Run as a single transaction.
-- Fail before copying anything if the database already has monthly contracts.
ALTER TABLE "SupplyContract" ADD COLUMN "month" TEXT;

CREATE TABLE "SupplyContract_monthly" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "hospitalId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "signatureFile" TEXT,
    "sourcePdf" TEXT,
    "signedPdf" TEXT,
    "signedAt" DATETIME,
    "signedById" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SupplyContract_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Legacy rows have no period. Use the signing date, or last edit, in Jakarta.
-- Prisma SQLite stores milliseconds; the D1 adapter also writes ISO dates.
INSERT INTO "SupplyContract_monthly" (
    "id", "hospitalId", "month", "title", "body", "signatureFile", "sourcePdf",
    "signedPdf", "signedAt", "signedById", "updatedAt"
)
SELECT "id", "hospitalId",
    CASE WHEN typeof(coalesce("signedAt", "updatedAt")) IN ('integer', 'real')
        THEN strftime('%Y-%m', coalesce("signedAt", "updatedAt") / 1000, 'unixepoch', '+7 hours')
        ELSE strftime('%Y-%m', coalesce("signedAt", "updatedAt"), '+7 hours')
    END,
    "title", "body", "signatureFile", "sourcePdf", "signedPdf", "signedAt", "signedById", "updatedAt"
FROM "SupplyContract";

DROP TABLE "SupplyContract";
ALTER TABLE "SupplyContract_monthly" RENAME TO "SupplyContract";
CREATE UNIQUE INDEX "SupplyContract_hospitalId_month_key" ON "SupplyContract"("hospitalId", "month");
CREATE INDEX "SupplyContract_month_idx" ON "SupplyContract"("month");
