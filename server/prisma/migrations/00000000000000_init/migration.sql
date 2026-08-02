-- CreateEnum
CREATE TYPE "QueueEntryStatus" AS ENUM ('waiting', 'served', 'cancelled', 'no_show');

-- CreateTable
CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL,
    "patientName" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "confirmationCode" TEXT,
    "queueId" TEXT NOT NULL,
    "visitDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QueueEntry" (
    "id" TEXT NOT NULL,
    "queueId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "ticketNumber" INTEGER NOT NULL,
    "status" "QueueEntryStatus" NOT NULL DEFAULT 'waiting',
    "checkedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "servedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "positionSnapshot" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QueueEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QueueStats" (
    "queueId" TEXT NOT NULL,
    "avgWaitMinutes" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "servedCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QueueStats_pkey" PRIMARY KEY ("queueId")
);

-- CreateIndex
CREATE INDEX "Appointment_queueId_visitDate_idx" ON "Appointment"("queueId", "visitDate");

-- CreateIndex
CREATE INDEX "Appointment_confirmationCode_idx" ON "Appointment"("confirmationCode");

-- CreateIndex
CREATE INDEX "QueueEntry_queueId_status_checkedInAt_idx" ON "QueueEntry"("queueId", "status", "checkedInAt");

-- AddForeignKey
ALTER TABLE "QueueEntry" ADD CONSTRAINT "QueueEntry_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Manually-added migration (Prisma has no native partial-index support):
-- Design Review (Step 3) agreed decision #4 / requirements AC4 — enforce
-- "one waiting QueueEntry per appointmentId" atomically at the DB layer so
-- a race between two near-simultaneous check-in requests for the same
-- appointment cannot create two `waiting` tickets.
CREATE UNIQUE INDEX "QueueEntry_appointmentId_waiting_unique"
    ON "QueueEntry" ("appointmentId")
    WHERE "status" = 'waiting';
