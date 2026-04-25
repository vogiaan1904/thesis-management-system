-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'DOMAIN_AUTO_CLASSIFIED';

-- AlterTable
ALTER TABLE "domains" ADD COLUMN     "needsGroupClassification" BOOLEAN NOT NULL DEFAULT true;
