-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'AUTO_TRANSITION_BLOCKED';

-- AlterTable
ALTER TABLE "periods" ADD COLUMN     "autoTransition" BOOLEAN NOT NULL DEFAULT true;
