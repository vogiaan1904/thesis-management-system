-- CreateEnum
CREATE TYPE "DiscrepancyAction" AS ENUM ('RESOLVE', 'IGNORE', 'REMOVE_APPLICATION', 'GRANT_EXEMPTION', 'AWAITING_STUDENT');

-- AlterTable
ALTER TABLE "verification_discrepancies" ADD COLUMN     "action" "DiscrepancyAction";
