-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "username" TEXT,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "shiftAssignment" INTEGER,
    "station" TEXT,
    "hospitalName" TEXT,
    "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "workDate" TEXT NOT NULL,
    "shift" INTEGER NOT NULL,
    "clockInAt" DATETIME NOT NULL,
    "clockOutAt" DATETIME,
    "note" TEXT,
    CONSTRAINT "Attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MachineCheck" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workDate" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "shift" INTEGER NOT NULL,
    "operatorId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "checklist" TEXT NOT NULL,
    "notes" TEXT,
    "photoUrl" TEXT,
    "photoName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MachineCheck_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FillingBatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workDate" TEXT NOT NULL,
    "shift" INTEGER NOT NULL,
    "batchNumber" INTEGER NOT NULL,
    "gasType" TEXT NOT NULL,
    "serials" TEXT NOT NULL,
    "pressureBar" REAL NOT NULL,
    "cylinderCount" INTEGER NOT NULL DEFAULT 3,
    "notes" TEXT,
    "photoUrl" TEXT,
    "photoName" TEXT,
    "operatorId" TEXT NOT NULL,
    "operatorValidated" BOOLEAN NOT NULL DEFAULT false,
    "operatorValidatedAt" DATETIME,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "verificationNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FillingBatch_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ShiftSummary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workDate" TEXT NOT NULL,
    "shift" INTEGER NOT NULL,
    "totalBatches" INTEGER NOT NULL,
    "totalCylinders" INTEGER NOT NULL,
    "notes" TEXT,
    "photoUrl" TEXT,
    "photoName" TEXT,
    "operatorId" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "verificationNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShiftSummary_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FillReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workDate" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "cylinders6" INTEGER NOT NULL,
    "cylinders1" INTEGER NOT NULL,
    "shift" INTEGER NOT NULL,
    "notes" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FillReport_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MachineReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workDate" TEXT NOT NULL,
    "shift" INTEGER NOT NULL DEFAULT 1,
    "phase" TEXT NOT NULL DEFAULT 'start',
    "compressorHours" REAL NOT NULL,
    "fillerHours" REAL NOT NULL,
    "compressorPhotoUrl" TEXT NOT NULL,
    "compressorPhotoName" TEXT NOT NULL,
    "generatorPhotoUrl" TEXT NOT NULL,
    "generatorPhotoName" TEXT NOT NULL,
    "fillerPhotoUrl" TEXT NOT NULL,
    "fillerPhotoName" TEXT NOT NULL,
    "meterPhotoUrl" TEXT NOT NULL,
    "meterPhotoName" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MachineReport_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SupplyContract" (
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

-- CreateTable
CREATE TABLE "BookClose" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "closedThrough" TEXT NOT NULL,
    "closedById" TEXT NOT NULL,
    "closedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "OxygenTarget" (
    "month" TEXT NOT NULL PRIMARY KEY,
    "cylinders" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "MonthValidation" (
    "month" TEXT NOT NULL PRIMARY KEY,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedById" TEXT,
    "verifiedAt" DATETIME,
    "note" TEXT,
    "recapPdf" TEXT,
    "recapSentAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "StoredFile" (
    "name" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bucket" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "WarningDismissal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "dismissedById" TEXT NOT NULL,
    "dismissedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "LedgerLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pairId" TEXT NOT NULL,
    "workDate" TEXT NOT NULL,
    "account" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "memo" TEXT NOT NULL,
    "categoryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ExpenseCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME
);

-- CreateTable
CREATE TABLE "MonitoredClient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastHealthJson" TEXT,
    "lastProfitJson" TEXT,
    "lastCheckedAt" DATETIME,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "VerificationEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VerificationEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "Attendance_workDate_shift_idx" ON "Attendance"("workDate", "shift");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_userId_workDate_shift_key" ON "Attendance"("userId", "workDate", "shift");

-- CreateIndex
CREATE INDEX "MachineCheck_workDate_idx" ON "MachineCheck"("workDate");

-- CreateIndex
CREATE UNIQUE INDEX "MachineCheck_workDate_phase_key" ON "MachineCheck"("workDate", "phase");

-- CreateIndex
CREATE INDEX "FillingBatch_workDate_shift_idx" ON "FillingBatch"("workDate", "shift");

-- CreateIndex
CREATE UNIQUE INDEX "FillingBatch_workDate_shift_batchNumber_key" ON "FillingBatch"("workDate", "shift", "batchNumber");

-- CreateIndex
CREATE INDEX "ShiftSummary_workDate_idx" ON "ShiftSummary"("workDate");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftSummary_workDate_shift_key" ON "ShiftSummary"("workDate", "shift");

-- CreateIndex
CREATE INDEX "FillReport_workDate_idx" ON "FillReport"("workDate");

-- CreateIndex
CREATE INDEX "MachineReport_workDate_idx" ON "MachineReport"("workDate");

-- CreateIndex
CREATE UNIQUE INDEX "MachineReport_operatorId_workDate_shift_phase_key" ON "MachineReport"("operatorId", "workDate", "shift", "phase");

-- CreateIndex
CREATE INDEX "SupplyContract_month_idx" ON "SupplyContract"("month");

-- CreateIndex
CREATE UNIQUE INDEX "SupplyContract_hospitalId_month_key" ON "SupplyContract"("hospitalId", "month");

-- CreateIndex
CREATE INDEX "LoginAttempt_bucket_createdAt_idx" ON "LoginAttempt"("bucket", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WarningDismissal_key_key" ON "WarningDismissal"("key");

-- CreateIndex
CREATE INDEX "LedgerLine_workDate_idx" ON "LedgerLine"("workDate");

-- CreateIndex
CREATE INDEX "LedgerLine_pairId_idx" ON "LedgerLine"("pairId");
CREATE INDEX "LedgerLine_categoryId_idx" ON "LedgerLine"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "ApiKey_keyHash_key" ON "ApiKey"("keyHash");

-- CreateIndex
CREATE INDEX "ApiKey_keyPrefix_idx" ON "ApiKey"("keyPrefix");

-- CreateIndex
CREATE INDEX "VerificationEvent_targetId_idx" ON "VerificationEvent"("targetId");

