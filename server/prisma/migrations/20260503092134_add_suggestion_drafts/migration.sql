/*
  Warnings:

  - You are about to drop the column `position` on the `council_members` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "SuggestionDraftType" AS ENUM ('REVIEWER_PLAN', 'COMMITTEE_SUGGESTION');

-- CreateEnum
CREATE TYPE "SuggestionDraftStatus" AS ENUM ('SAVED', 'APPLIED');

-- DropIndex
DROP INDEX "council_members_councilId_position_key";

-- AlterTable
ALTER TABLE "council_members" DROP COLUMN "position";

-- CreateTable
CREATE TABLE "suggestion_drafts" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "type" "SuggestionDraftType" NOT NULL,
    "status" "SuggestionDraftStatus" NOT NULL DEFAULT 'SAVED',
    "data" JSONB NOT NULL,
    "config" JSONB NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suggestion_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "suggestion_drafts_periodId_idx" ON "suggestion_drafts"("periodId");

-- CreateIndex
CREATE UNIQUE INDEX "suggestion_drafts_periodId_type_key" ON "suggestion_drafts"("periodId", "type");

-- AddForeignKey
ALTER TABLE "suggestion_drafts" ADD CONSTRAINT "suggestion_drafts_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suggestion_drafts" ADD CONSTRAINT "suggestion_drafts_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
