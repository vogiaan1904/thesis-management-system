-- CreateEnum
CREATE TYPE "SemesterStatus" AS ENUM ('PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'COMPLETED');

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "semesterId" TEXT,
ADD COLUMN     "templateId" TEXT;

-- AlterTable
ALTER TABLE "verification_batches" ADD COLUMN     "semesterId" TEXT;

-- CreateTable
CREATE TABLE "semesters" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "status" "SemesterStatus" NOT NULL DEFAULT 'PLANNING',
    "planningStartDate" TIMESTAMP(3),
    "planningEndDate" TIMESTAMP(3),
    "registrationStartDate" TIMESTAMP(3),
    "registrationEndDate" TIMESTAMP(3),
    "reviewDeadline" TIMESTAMP(3),
    "verificationDate" TIMESTAMP(3),
    "maxApplicationsPerStudent" INTEGER NOT NULL DEFAULT 3,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_templates" (
    "id" TEXT NOT NULL,
    "titleVn" TEXT NOT NULL,
    "titleEn" TEXT,
    "description" TEXT NOT NULL,
    "topicType" "TopicType" NOT NULL,
    "phase1Requirements" TEXT,
    "phase2Requirements" TEXT,
    "prerequisites" TEXT,
    "references" JSONB,
    "programTypes" TEXT[],
    "department" TEXT NOT NULL,
    "defaultMaxStudents" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "instructorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "semesters_code_key" ON "semesters"("code");

-- CreateIndex
CREATE INDEX "registrations_status_idx" ON "registrations"("status");

-- CreateIndex
CREATE INDEX "registrations_studentId_idx" ON "registrations"("studentId");

-- CreateIndex
CREATE INDEX "topics_semesterId_idx" ON "topics"("semesterId");

-- CreateIndex
CREATE INDEX "topics_instructorId_idx" ON "topics"("instructorId");

-- CreateIndex
CREATE INDEX "verification_batches_semesterId_idx" ON "verification_batches"("semesterId");

-- AddForeignKey
ALTER TABLE "topic_templates" ADD CONSTRAINT "topic_templates_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "semesters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "topic_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_batches" ADD CONSTRAINT "verification_batches_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "semesters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
