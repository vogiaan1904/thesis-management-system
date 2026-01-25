/*
  Warnings:

  - You are about to drop the column `registrationId` on the `theses` table. All the data in the column will be lost.
  - You are about to drop the column `teamMemberId` on the `theses` table. All the data in the column will be lost.
  - You are about to drop the column `teamMemberName` on the `theses` table. All the data in the column will be lost.
  - Added the required column `periodId` to the `registrations` table without a default value. This is not possible if the table is not empty.
  - Added the required column `instructorId` to the `theses` table without a default value. This is not possible if the table is not empty.
  - Added the required column `periodId` to the `theses` table without a default value. This is not possible if the table is not empty.
  - Added the required column `student1Id` to the `theses` table without a default value. This is not possible if the table is not empty.
  - Added the required column `student1Name` to the `theses` table without a default value. This is not possible if the table is not empty.
  - Made the column `goals` on table `theses` required. This step will fail if there are existing NULL values in that column.
  - Made the column `thesisTitle` on table `theses` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "CourseType" AS ENUM ('PRE_THESIS', 'THESIS');

-- CreateEnum
CREATE TYPE "RegistrationType" AS ENUM ('PRE_THESIS_APPLICATION', 'THESIS_REGISTRATION');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "DiscrepancyType" AS ENUM ('STUDENT_IN_EDUSOFT_NOT_TMS', 'STUDENT_IN_TMS_NOT_EDUSOFT');

-- CreateEnum
CREATE TYPE "DiscrepancyStatus" AS ENUM ('PENDING', 'RESOLVED', 'IGNORED');

-- DropForeignKey
ALTER TABLE "registrations" DROP CONSTRAINT "registrations_topicId_fkey";

-- DropForeignKey
ALTER TABLE "theses" DROP CONSTRAINT "theses_registrationId_fkey";

-- DropIndex
DROP INDEX "theses_registrationId_key";

-- AlterTable
ALTER TABLE "registrations" ADD COLUMN     "periodId" TEXT NOT NULL,
ADD COLUMN     "registrationType" "RegistrationType" NOT NULL DEFAULT 'PRE_THESIS_APPLICATION',
ADD COLUMN     "thesisId" TEXT,
ALTER COLUMN "topicId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "theses" DROP COLUMN "registrationId",
DROP COLUMN "teamMemberId",
DROP COLUMN "teamMemberName",
ADD COLUMN     "extraInstructors" JSONB,
ADD COLUMN     "instructorId" TEXT NOT NULL,
ADD COLUMN     "periodId" TEXT NOT NULL,
ADD COLUMN     "student1Id" TEXT NOT NULL,
ADD COLUMN     "student1Name" TEXT NOT NULL,
ADD COLUMN     "student1PersonalEmail" TEXT,
ADD COLUMN     "student1Phone" TEXT,
ADD COLUMN     "student2Id" TEXT,
ADD COLUMN     "student2Name" TEXT,
ADD COLUMN     "student2PersonalEmail" TEXT,
ADD COLUMN     "student2Phone" TEXT,
ALTER COLUMN "status" DROP DEFAULT,
ALTER COLUMN "goals" SET NOT NULL,
ALTER COLUMN "thesisTitle" SET NOT NULL;

-- CreateTable
CREATE TABLE "course_enrollments" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "courseType" "CourseType" NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "major" TEXT NOT NULL,
    "program" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollment_batches" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "courseType" "CourseType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "uploadedBy" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalStudents" INTEGER NOT NULL,
    "processedAt" TIMESTAMP(3),
    "status" "BatchStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "enrollment_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_discrepancies" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "courseType" "CourseType" NOT NULL,
    "batchId" TEXT NOT NULL,
    "discrepancyType" "DiscrepancyType" NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "relatedEntityId" TEXT,
    "status" "DiscrepancyStatus" NOT NULL DEFAULT 'PENDING',
    "resolution" TEXT,
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_discrepancies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "course_enrollments_periodId_courseType_idx" ON "course_enrollments"("periodId", "courseType");

-- CreateIndex
CREATE INDEX "course_enrollments_studentId_idx" ON "course_enrollments"("studentId");

-- CreateIndex
CREATE INDEX "course_enrollments_batchId_idx" ON "course_enrollments"("batchId");

-- CreateIndex
CREATE INDEX "enrollment_batches_periodId_courseType_idx" ON "enrollment_batches"("periodId", "courseType");

-- CreateIndex
CREATE INDEX "verification_discrepancies_periodId_courseType_idx" ON "verification_discrepancies"("periodId", "courseType");

-- CreateIndex
CREATE INDEX "verification_discrepancies_status_idx" ON "verification_discrepancies"("status");

-- CreateIndex
CREATE INDEX "verification_discrepancies_discrepancyType_idx" ON "verification_discrepancies"("discrepancyType");

-- CreateIndex
CREATE INDEX "registrations_periodId_idx" ON "registrations"("periodId");

-- CreateIndex
CREATE INDEX "registrations_topicId_idx" ON "registrations"("topicId");

-- CreateIndex
CREATE INDEX "registrations_thesisId_idx" ON "registrations"("thesisId");

-- CreateIndex
CREATE INDEX "registrations_periodId_registrationType_idx" ON "registrations"("periodId", "registrationType");

-- CreateIndex
CREATE INDEX "theses_student1Id_idx" ON "theses"("student1Id");

-- CreateIndex
CREATE INDEX "theses_student2Id_idx" ON "theses"("student2Id");

-- CreateIndex
CREATE INDEX "theses_periodId_idx" ON "theses"("periodId");

-- CreateIndex
CREATE INDEX "theses_instructorId_idx" ON "theses"("instructorId");

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "enrollment_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_batches" ADD CONSTRAINT "enrollment_batches_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollment_batches" ADD CONSTRAINT "enrollment_batches_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_discrepancies" ADD CONSTRAINT "verification_discrepancies_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_discrepancies" ADD CONSTRAINT "verification_discrepancies_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "enrollment_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_discrepancies" ADD CONSTRAINT "verification_discrepancies_resolvedBy_fkey" FOREIGN KEY ("resolvedBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_student1Id_fkey" FOREIGN KEY ("student1Id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_student2Id_fkey" FOREIGN KEY ("student2Id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
