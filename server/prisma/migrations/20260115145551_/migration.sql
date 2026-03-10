/*
  Warnings:

  - The values [DEPARTMENT_REVOKED] on the enum `RegistrationStatus` will be removed. If these variants are still used in the database, this will fail.
  - The values [DEPARTMENT] on the enum `UserRole` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `departmentComment` on the `registrations` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `topic_templates` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `users` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "RegistrationStatus_new" AS ENUM ('PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_ACCEPTED', 'INSTRUCTOR_DENIED', 'VERIFIED', 'INVALID_CREDITS', 'NOT_ENROLLED_EDUSOFT', 'ADMIN_REVOKED');
ALTER TABLE "registrations" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "registrations" ALTER COLUMN "status" TYPE "RegistrationStatus_new" USING ("status"::text::"RegistrationStatus_new");
ALTER TYPE "RegistrationStatus" RENAME TO "RegistrationStatus_old";
ALTER TYPE "RegistrationStatus_new" RENAME TO "RegistrationStatus";
DROP TYPE "RegistrationStatus_old";
ALTER TABLE "registrations" ALTER COLUMN "status" SET DEFAULT 'PENDING_INSTRUCTOR_REVIEW';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "UserRole_new" AS ENUM ('STUDENT', 'INSTRUCTOR', 'ADMIN');
ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "role" TYPE "UserRole_new" USING ("role"::text::"UserRole_new");
ALTER TYPE "UserRole" RENAME TO "UserRole_old";
ALTER TYPE "UserRole_new" RENAME TO "UserRole";
DROP TYPE "UserRole_old";
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'STUDENT';
COMMIT;

-- AlterTable
ALTER TABLE "registrations" DROP COLUMN "departmentComment",
ADD COLUMN     "adminComment" TEXT;

-- AlterTable
ALTER TABLE "topic_templates" DROP COLUMN "department";

-- AlterTable
ALTER TABLE "topics" DROP COLUMN "department";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "department";
