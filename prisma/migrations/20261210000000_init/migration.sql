-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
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
CREATE INDEX "VerificationEvent_targetId_idx" ON "VerificationEvent"("targetId");
