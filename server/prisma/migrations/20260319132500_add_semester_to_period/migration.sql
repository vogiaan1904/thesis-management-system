-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'APPLICATION_WITHDRAWN';
ALTER TYPE "NotificationType" ADD VALUE 'THESIS_INFO_UPDATED';

-- AlterTable
ALTER TABLE "periods" ADD COLUMN     "semester" INTEGER;
