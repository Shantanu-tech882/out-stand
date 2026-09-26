-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('PENDING', 'STALE_UNKNOWN', 'SETTLED', 'RELEASED', 'EXPIRED');

-- AlterTable
ALTER TABLE "AIUsageLog" ADD COLUMN     "reservationId" TEXT;

-- AlterTable
ALTER TABLE "UserSubscription" ADD COLUMN     "pendingCredits" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "AICreditReservation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "creditsReserved" INTEGER NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
    "failureReason" TEXT,
    "billingCycleStart" TIMESTAMP(3) NOT NULL,
    "billingCycleEnd" TIMESTAMP(3) NOT NULL,
    "settledAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AICreditReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AICreditReservation_userId_status_idx" ON "AICreditReservation"("userId", "status");

-- CreateIndex
CREATE INDEX "AICreditReservation_userId_status_createdAt_idx" ON "AICreditReservation"("userId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AICreditReservation_status_createdAt_idx" ON "AICreditReservation"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AIUsageLog_reservationId_key" ON "AIUsageLog"("reservationId");

-- AddForeignKey
ALTER TABLE "AIUsageLog" ADD CONSTRAINT "AIUsageLog_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "AICreditReservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
