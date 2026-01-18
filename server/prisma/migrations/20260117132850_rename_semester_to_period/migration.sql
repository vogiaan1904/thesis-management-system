-- Rename Semester to Period migration
-- This migration preserves all data while renaming:
-- 1. SemesterStatus enum → PeriodStatus enum
-- 2. semesters table → periods table
-- 3. semesterId columns → periodId columns
-- 4. isActive column → isCurrent column

-- Step 1: Rename the enum type
ALTER TYPE "SemesterStatus" RENAME TO "PeriodStatus";

-- Step 2: Rename the table
ALTER TABLE "semesters" RENAME TO "periods";

-- Step 3: Rename the isActive column to isCurrent
ALTER TABLE "periods" RENAME COLUMN "isActive" TO "isCurrent";

-- Step 4: Rename semesterId columns in related tables
ALTER TABLE "topics" RENAME COLUMN "semesterId" TO "periodId";
ALTER TABLE "verification_batches" RENAME COLUMN "semesterId" TO "periodId";

-- Step 5: Rename the legacy 'semester' column in verification_batches to 'period'
ALTER TABLE "verification_batches" RENAME COLUMN "semester" TO "period";

-- Step 6: Drop old indexes
DROP INDEX IF EXISTS "topics_semesterId_idx";
DROP INDEX IF EXISTS "verification_batches_semesterId_idx";

-- Step 7: Create new indexes with updated names
CREATE INDEX "topics_periodId_idx" ON "topics"("periodId");
CREATE INDEX "verification_batches_periodId_idx" ON "verification_batches"("periodId");

-- Step 8: Drop and recreate foreign key constraints with new names
ALTER TABLE "topics" DROP CONSTRAINT IF EXISTS "topics_semesterId_fkey";
ALTER TABLE "topics" ADD CONSTRAINT "topics_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "verification_batches" DROP CONSTRAINT IF EXISTS "verification_batches_semesterId_fkey";
ALTER TABLE "verification_batches" ADD CONSTRAINT "verification_batches_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;
