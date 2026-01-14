/*
  Warnings:

  - A unique constraint covering the columns `[microsoftId]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "ThesisStatus" AS ENUM ('IN_PROGRESS', 'PHASE1_SUBMITTED', 'PHASE2_SUBMITTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SubmissionType" AS ENUM ('REPORT', 'REPOSITORY');

-- AlterTable
ALTER TABLE "semesters" ADD COLUMN     "phase1Deadline" TIMESTAMP(3),
ADD COLUMN     "phase2Deadline" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "authProvider" TEXT DEFAULT 'local',
ADD COLUMN     "lastOAuthLogin" TIMESTAMP(3),
ADD COLUMN     "microsoftId" TEXT,
ALTER COLUMN "password" DROP NOT NULL;

-- CreateTable
CREATE TABLE "theses" (
    "id" TEXT NOT NULL,
    "status" "ThesisStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "customTitle" TEXT,
    "notes" TEXT,
    "registrationId" TEXT NOT NULL,
    "phase1SubmittedAt" TIMESTAMP(3),
    "phase2SubmittedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "theses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thesis_submissions" (
    "id" TEXT NOT NULL,
    "type" "SubmissionType" NOT NULL,
    "phase" INTEGER NOT NULL,
    "fileName" TEXT,
    "filePath" TEXT,
    "fileSize" INTEGER,
    "mimeType" TEXT,
    "repositoryUrl" TEXT,
    "repositoryName" TEXT,
    "description" TEXT,
    "thesisId" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thesis_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "theses_registrationId_key" ON "theses"("registrationId");

-- CreateIndex
CREATE INDEX "theses_status_idx" ON "theses"("status");

-- CreateIndex
CREATE INDEX "thesis_submissions_thesisId_idx" ON "thesis_submissions"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_submissions_phase_idx" ON "thesis_submissions"("phase");

-- CreateIndex
CREATE UNIQUE INDEX "users_microsoftId_key" ON "users"("microsoftId");

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "registrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_submissions" ADD CONSTRAINT "thesis_submissions_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
