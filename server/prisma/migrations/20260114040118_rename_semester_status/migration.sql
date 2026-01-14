/*
  Warnings:

  - The values [COMPLETED] on the enum `SemesterStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "SemesterStatus_new" AS ENUM ('PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION');
ALTER TABLE "semesters" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "semesters" ALTER COLUMN "status" TYPE "SemesterStatus_new" USING ("status"::text::"SemesterStatus_new");
ALTER TYPE "SemesterStatus" RENAME TO "SemesterStatus_old";
ALTER TYPE "SemesterStatus_new" RENAME TO "SemesterStatus";
DROP TYPE "SemesterStatus_old";
ALTER TABLE "semesters" ALTER COLUMN "status" SET DEFAULT 'PLANNING';
COMMIT;
