/*
  Warnings:

  - You are about to drop the column `customTitle` on the `theses` table. All the data in the column will be lost.
  - You are about to drop the `registration_forms` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `registrations` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `topic_templates` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `topics` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "PreThesisApplicationStatus" AS ENUM ('PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_ACCEPTED', 'INSTRUCTOR_DENIED', 'VERIFIED', 'INVALID_CREDITS', 'NOT_ENROLLED_EDUSOFT', 'ADMIN_REVOKED');

-- CreateEnum
CREATE TYPE "ThesisEnrollmentStatus" AS ENUM ('PENDING_VERIFICATION', 'VERIFIED', 'NOT_ENROLLED_EDUSOFT', 'INVALID_CREDITS', 'ADMIN_REVOKED');

-- DropForeignKey
ALTER TABLE "registration_forms" DROP CONSTRAINT "registration_forms_registrationId_fkey";

-- DropForeignKey
ALTER TABLE "registrations" DROP CONSTRAINT "registrations_periodId_fkey";

-- DropForeignKey
ALTER TABLE "registrations" DROP CONSTRAINT "registrations_studentId_fkey";

-- DropForeignKey
ALTER TABLE "registrations" DROP CONSTRAINT "registrations_thesisId_fkey";

-- DropForeignKey
ALTER TABLE "registrations" DROP CONSTRAINT "registrations_topicId_fkey";

-- DropForeignKey
ALTER TABLE "topic_templates" DROP CONSTRAINT "topic_templates_instructorId_fkey";

-- DropForeignKey
ALTER TABLE "topics" DROP CONSTRAINT "topics_instructorId_fkey";

-- DropForeignKey
ALTER TABLE "topics" DROP CONSTRAINT "topics_periodId_fkey";

-- DropForeignKey
ALTER TABLE "topics" DROP CONSTRAINT "topics_templateId_fkey";

-- AlterTable
ALTER TABLE "theses" DROP COLUMN "customTitle",
ALTER COLUMN "status" SET DEFAULT 'IN_PROGRESS';

-- DropTable
DROP TABLE "registration_forms";

-- DropTable
DROP TABLE "registrations";

-- DropTable
DROP TABLE "topic_templates";

-- DropTable
DROP TABLE "topics";

-- DropEnum
DROP TYPE "RegistrationStatus";

-- DropEnum
DROP TYPE "RegistrationType";

-- CreateTable
CREATE TABLE "pre_thesis_topic_templates" (
    "id" TEXT NOT NULL,
    "titleVn" TEXT NOT NULL,
    "titleEn" TEXT,
    "description" TEXT NOT NULL,
    "topicType" "TopicType" NOT NULL,
    "phase1Requirements" TEXT,
    "phase2Requirements" TEXT,
    "prerequisites" TEXT,
    "references" JSONB,
    "extraInstructors" JSONB,
    "programTypes" TEXT[],
    "defaultMaxStudents" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "instructorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_thesis_topic_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_thesis_topics" (
    "id" TEXT NOT NULL,
    "topicCode" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "topicType" "TopicType" NOT NULL,
    "titleVn" TEXT NOT NULL,
    "titleEn" TEXT,
    "description" TEXT NOT NULL,
    "phase1Requirements" TEXT,
    "phase2Requirements" TEXT,
    "maxStudents" INTEGER NOT NULL DEFAULT 1,
    "currentStudents" INTEGER NOT NULL DEFAULT 0,
    "programTypes" TEXT[],
    "prerequisites" TEXT,
    "references" JSONB,
    "extraInstructors" JSONB,
    "status" "TopicStatus" NOT NULL DEFAULT 'ACTIVE',
    "templateId" TEXT,
    "instructorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_thesis_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_thesis_applications" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "status" "PreThesisApplicationStatus" NOT NULL DEFAULT 'PENDING_INSTRUCTOR_REVIEW',
    "thesisTitle" TEXT,
    "thesisGoals" TEXT,
    "thesisRequirements" TEXT,
    "teamMember2Id" TEXT,
    "teamMember2Name" TEXT,
    "transcriptUrl" TEXT,
    "motivationLetter" TEXT,
    "instructorComment" TEXT,
    "adminComment" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "creditsClaimed" INTEGER,
    "creditsVerified" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_thesis_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_thesis_application_forms" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "studentSignaturePath" TEXT,
    "instructorSignaturePath" TEXT,
    "studentSignedAt" TIMESTAMP(3),
    "instructorSignedAt" TIMESTAMP(3),
    "allSigned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_thesis_application_forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thesis_enrollments" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,
    "status" "ThesisEnrollmentStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "adminComment" TEXT,
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "creditsVerified" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "thesis_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pre_thesis_topics_topicCode_key" ON "pre_thesis_topics"("topicCode");

-- CreateIndex
CREATE INDEX "pre_thesis_topics_periodId_idx" ON "pre_thesis_topics"("periodId");

-- CreateIndex
CREATE INDEX "pre_thesis_topics_instructorId_idx" ON "pre_thesis_topics"("instructorId");

-- CreateIndex
CREATE INDEX "pre_thesis_topics_periodId_status_idx" ON "pre_thesis_topics"("periodId", "status");

-- CreateIndex
CREATE INDEX "pre_thesis_topics_periodId_topicType_idx" ON "pre_thesis_topics"("periodId", "topicType");

-- CreateIndex
CREATE INDEX "pre_thesis_applications_studentId_idx" ON "pre_thesis_applications"("studentId");

-- CreateIndex
CREATE INDEX "pre_thesis_applications_periodId_idx" ON "pre_thesis_applications"("periodId");

-- CreateIndex
CREATE INDEX "pre_thesis_applications_topicId_idx" ON "pre_thesis_applications"("topicId");

-- CreateIndex
CREATE INDEX "pre_thesis_applications_status_idx" ON "pre_thesis_applications"("status");

-- CreateIndex
CREATE INDEX "pre_thesis_applications_periodId_status_idx" ON "pre_thesis_applications"("periodId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "pre_thesis_applications_studentId_topicId_key" ON "pre_thesis_applications"("studentId", "topicId");

-- CreateIndex
CREATE UNIQUE INDEX "pre_thesis_application_forms_applicationId_key" ON "pre_thesis_application_forms"("applicationId");

-- CreateIndex
CREATE INDEX "pre_thesis_application_forms_applicationId_idx" ON "pre_thesis_application_forms"("applicationId");

-- CreateIndex
CREATE INDEX "thesis_enrollments_studentId_idx" ON "thesis_enrollments"("studentId");

-- CreateIndex
CREATE INDEX "thesis_enrollments_periodId_idx" ON "thesis_enrollments"("periodId");

-- CreateIndex
CREATE INDEX "thesis_enrollments_thesisId_idx" ON "thesis_enrollments"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_enrollments_status_idx" ON "thesis_enrollments"("status");

-- CreateIndex
CREATE INDEX "thesis_enrollments_periodId_status_idx" ON "thesis_enrollments"("periodId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "thesis_enrollments_studentId_thesisId_key" ON "thesis_enrollments"("studentId", "thesisId");

-- AddForeignKey
ALTER TABLE "pre_thesis_topic_templates" ADD CONSTRAINT "pre_thesis_topic_templates_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topics" ADD CONSTRAINT "pre_thesis_topics_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topics" ADD CONSTRAINT "pre_thesis_topics_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "pre_thesis_topic_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topics" ADD CONSTRAINT "pre_thesis_topics_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_applications" ADD CONSTRAINT "pre_thesis_applications_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_applications" ADD CONSTRAINT "pre_thesis_applications_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_applications" ADD CONSTRAINT "pre_thesis_applications_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "pre_thesis_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_application_forms" ADD CONSTRAINT "pre_thesis_application_forms_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "pre_thesis_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_enrollments" ADD CONSTRAINT "thesis_enrollments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_enrollments" ADD CONSTRAINT "thesis_enrollments_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_enrollments" ADD CONSTRAINT "thesis_enrollments_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
