-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_APPLICATION', 'APPLICATION_ACCEPTED', 'APPLICATION_DENIED', 'APPLICATION_REVOKED', 'VERIFICATION_VERIFIED', 'VERIFICATION_INVALID_CREDITS', 'VERIFICATION_NOT_ENROLLED', 'VERIFICATION_PENDING_CREDIT', 'THESIS_CREATED', 'THESIS_COMPLETED', 'DELIVERABLE_SUBMITTED', 'SIGNATURE_UPLOADED', 'ALL_SIGNATURES_COMPLETE', 'SIGNATURE_DELETED', 'PERIOD_REGISTRATION_OPEN', 'PERIOD_REVIEW_STARTED', 'PERIOD_VERIFICATION_STARTED', 'PERIOD_EXECUTION_STARTED', 'BATCH_PROCESSING_COMPLETE', 'DISCREPANCY_DETECTED', 'ENROLLMENT_REVOKED', 'MANUAL_CREDIT_UPDATE');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "priority" "NotificationPriority" NOT NULL DEFAULT 'MEDIUM',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "entityId" TEXT,
    "entityType" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_userId_isRead_idx" ON "notifications"("userId", "isRead");

-- CreateIndex
CREATE INDEX "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_type_idx" ON "notifications"("type");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
