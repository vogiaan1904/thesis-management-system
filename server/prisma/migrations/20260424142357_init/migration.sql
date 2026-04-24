-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'INSTRUCTOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "TopicType" AS ENUM ('THESIS', 'CAPSTONE');

-- CreateEnum
CREATE TYPE "TopicStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'FULL');

-- CreateEnum
CREATE TYPE "PeriodStatus" AS ENUM ('PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ThesisStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'PHASE1_GRADING', 'ELIGIBLE_FOR_DEFENSE', 'NOT_ELIGIBLE', 'DEFENSE_SCHEDULED', 'COMPLETED', 'FAILED', 'DROPPED');

-- CreateEnum
CREATE TYPE "PreThesisStatus" AS ENUM ('IN_PROGRESS');

-- CreateEnum
CREATE TYPE "SubmissionType" AS ENUM ('REPORT', 'REPOSITORY');

-- CreateEnum
CREATE TYPE "CourseType" AS ENUM ('PRE_THESIS', 'THESIS');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "DiscrepancyType" AS ENUM ('STUDENT_IN_EDUSOFT_NOT_TMS', 'STUDENT_IN_TMS_NOT_EDUSOFT');

-- CreateEnum
CREATE TYPE "DiscrepancyStatus" AS ENUM ('PENDING', 'RESOLVED', 'IGNORED');

-- CreateEnum
CREATE TYPE "DiscrepancyAction" AS ENUM ('RESOLVE', 'IGNORE', 'REMOVE_APPLICATION', 'GRANT_EXEMPTION', 'AWAITING_STUDENT');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_APPLICATION', 'APPLICATION_ACCEPTED', 'APPLICATION_DENIED', 'APPLICATION_REVOKED', 'VERIFICATION_VERIFIED', 'VERIFICATION_INVALID_CREDITS', 'VERIFICATION_NOT_ENROLLED', 'VERIFICATION_PENDING_CREDIT', 'THESIS_CREATED', 'THESIS_COMPLETED', 'DELIVERABLE_SUBMITTED', 'SIGNATURE_UPLOADED', 'ALL_SIGNATURES_COMPLETE', 'SIGNATURE_DELETED', 'PERIOD_REGISTRATION_OPEN', 'PERIOD_REVIEW_STARTED', 'PERIOD_VERIFICATION_STARTED', 'PERIOD_EXECUTION_STARTED', 'AUTO_TRANSITION_BLOCKED', 'BATCH_PROCESSING_COMPLETE', 'DISCREPANCY_DETECTED', 'ENROLLMENT_REVOKED', 'MANUAL_CREDIT_UPDATE', 'APPLICATION_WITHDRAWN', 'THESIS_INFO_UPDATED', 'REVIEWER_ASSIGNED', 'PHASE1_GRADE_SUBMITTED', 'DEFENSE_ELIGIBILITY', 'THESIS_ASSIGNED_TO_COUNCIL', 'PHASE2_GRADE_SUBMITTED', 'FINAL_GRADE_CALCULATED', 'THESIS_DROPPED');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "GradeType" AS ENUM ('SUPERVISOR', 'REVIEWER', 'COUNCIL');

-- CreateEnum
CREATE TYPE "CouncilRole" AS ENUM ('CHAIR', 'MEMBER', 'SECRETARY');

-- CreateEnum
CREATE TYPE "PreThesisApplicationStatus" AS ENUM ('PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_ACCEPTED', 'INSTRUCTOR_DENIED', 'VERIFIED', 'INVALID_CREDITS', 'NOT_ENROLLED_EDUSOFT', 'ADMIN_REVOKED', 'PENDING_CREDIT_UPDATE');

-- CreateEnum
CREATE TYPE "ThesisEnrollmentStatus" AS ENUM ('PENDING_VERIFICATION', 'VERIFIED', 'NOT_ENROLLED_EDUSOFT', 'INVALID_CREDITS', 'ADMIN_REVOKED', 'PENDING_CREDIT_UPDATE');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "major" TEXT,
    "program" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "academicTitle" TEXT,
    "microsoftId" TEXT,
    "authProvider" TEXT DEFAULT 'local',
    "lastOAuthLogin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periods" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "semester" INTEGER,
    "status" "PeriodStatus" NOT NULL DEFAULT 'PLANNING',
    "planningStartDate" TIMESTAMP(3),
    "planningEndDate" TIMESTAMP(3),
    "registrationStartDate" TIMESTAMP(3),
    "registrationEndDate" TIMESTAMP(3),
    "reviewDeadline" TIMESTAMP(3),
    "verificationDate" TIMESTAMP(3),
    "submissionDeadline" TIMESTAMP(3),
    "maxApplicationsPerStudent" INTEGER NOT NULL DEFAULT 3,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "autoTransition" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_thesis_topic_templates" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "topicType" "TopicType" NOT NULL,
    "phase1Requirements" TEXT,
    "phase2Requirements" TEXT,
    "prerequisites" TEXT,
    "references" JSONB,
    "extraInstructors" JSONB,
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
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "phase1Requirements" TEXT,
    "phase2Requirements" TEXT,
    "maxStudents" INTEGER NOT NULL DEFAULT 1,
    "currentStudents" INTEGER NOT NULL DEFAULT 0,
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
CREATE TABLE "pre_theses" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "status" "PreThesisStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_theses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_thesis_submissions" (
    "id" TEXT NOT NULL,
    "preThesisId" TEXT NOT NULL,
    "type" "SubmissionType" NOT NULL,
    "fileName" TEXT,
    "filePath" TEXT,
    "fileSize" INTEGER,
    "mimeType" TEXT,
    "repositoryUrl" TEXT,
    "repositoryName" TEXT,
    "description" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pre_thesis_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thesis_topic_registration_forms" (
    "id" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,
    "studentSignaturePath" TEXT,
    "instructorSignaturePath" TEXT,
    "studentSignedAt" TIMESTAMP(3),
    "instructorSignedAt" TIMESTAMP(3),
    "allSigned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "thesis_topic_registration_forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theses" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "studentPersonalEmail" TEXT,
    "studentPhone" TEXT,
    "thesisTitle" TEXT NOT NULL,
    "goals" TEXT NOT NULL,
    "agreedRequirements" TEXT,
    "notes" TEXT,
    "extraInstructors" JSONB,
    "status" "ThesisStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "enrollmentStatus" "ThesisEnrollmentStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "enrollmentAdminComment" TEXT,
    "enrollmentVerifiedBy" TEXT,
    "enrollmentVerifiedAt" TIMESTAMP(3),
    "creditsVerified" INTEGER,
    "finalGrade" DOUBLE PRECISION,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "theses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thesis_submissions" (
    "id" TEXT NOT NULL,
    "type" "SubmissionType" NOT NULL,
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

-- CreateTable
CREATE TABLE "domains" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "domain_groups" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "domain_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "domain_group_members" (
    "groupId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,

    CONSTRAINT "domain_group_members_pkey" PRIMARY KEY ("groupId","domainId")
);

-- CreateTable
CREATE TABLE "instructor_domains" (
    "instructorId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_domains_pkey" PRIMARY KEY ("instructorId","domainId")
);

-- CreateTable
CREATE TABLE "pre_thesis_topic_template_domains" (
    "templateId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,

    CONSTRAINT "pre_thesis_topic_template_domains_pkey" PRIMARY KEY ("templateId","domainId")
);

-- CreateTable
CREATE TABLE "pre_thesis_topic_domains" (
    "topicId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,

    CONSTRAINT "pre_thesis_topic_domains_pkey" PRIMARY KEY ("topicId","domainId")
);

-- CreateTable
CREATE TABLE "thesis_domains" (
    "thesisId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,

    CONSTRAINT "thesis_domains_pkey" PRIMARY KEY ("thesisId","domainId")
);

-- CreateTable
CREATE TABLE "thesis_reviewers" (
    "id" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "assignedBy" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thesis_reviewers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "defense_councils" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "defense_councils_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "council_members" (
    "id" TEXT NOT NULL,
    "councilId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "CouncilRole" NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "council_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "defense_council_theses" (
    "id" TEXT NOT NULL,
    "councilId" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,

    CONSTRAINT "defense_council_theses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thesis_grades" (
    "id" TEXT NOT NULL,
    "thesisId" TEXT NOT NULL,
    "graderId" TEXT NOT NULL,
    "gradeType" "GradeType" NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "comment" TEXT,
    "gradedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "thesis_grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "council_grade_criteria" (
    "id" TEXT NOT NULL,
    "thesisGradeId" TEXT NOT NULL,
    "criterionIndex" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "council_grade_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_enrollments" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "courseType" "CourseType" NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "credits" INTEGER,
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
    "action" "DiscrepancyAction",
    "resolution" TEXT,
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_discrepancies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_credit_requirements" (
    "id" TEXT NOT NULL,
    "batchYear" INTEGER NOT NULL,
    "major" TEXT NOT NULL,
    "totalRequiredCredits" INTEGER NOT NULL,
    "thesisCourseCredits" INTEGER NOT NULL DEFAULT 10,
    "minimumPercentage" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
    "curriculumVersion" TEXT,
    "notes" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "batch_credit_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "priority" "NotificationPriority" NOT NULL DEFAULT 'MEDIUM',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "entityId" TEXT,
    "entityType" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_batches" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "uploadedBy" TEXT NOT NULL,
    "results" JSONB NOT NULL,
    "errors" TEXT,
    "periodId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_batches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_userId_key" ON "users"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_microsoftId_key" ON "users"("microsoftId");

-- CreateIndex
CREATE UNIQUE INDEX "periods_code_key" ON "periods"("code");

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
CREATE UNIQUE INDEX "pre_theses_applicationId_key" ON "pre_theses"("applicationId");

-- CreateIndex
CREATE INDEX "pre_theses_studentId_idx" ON "pre_theses"("studentId");

-- CreateIndex
CREATE INDEX "pre_theses_periodId_idx" ON "pre_theses"("periodId");

-- CreateIndex
CREATE INDEX "pre_theses_topicId_idx" ON "pre_theses"("topicId");

-- CreateIndex
CREATE INDEX "pre_theses_periodId_status_idx" ON "pre_theses"("periodId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "pre_theses_periodId_studentId_key" ON "pre_theses"("periodId", "studentId");

-- CreateIndex
CREATE INDEX "pre_thesis_submissions_preThesisId_idx" ON "pre_thesis_submissions"("preThesisId");

-- CreateIndex
CREATE UNIQUE INDEX "thesis_topic_registration_forms_thesisId_key" ON "thesis_topic_registration_forms"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_topic_registration_forms_thesisId_idx" ON "thesis_topic_registration_forms"("thesisId");

-- CreateIndex
CREATE INDEX "theses_studentId_idx" ON "theses"("studentId");

-- CreateIndex
CREATE INDEX "theses_studentUserId_idx" ON "theses"("studentUserId");

-- CreateIndex
CREATE INDEX "theses_periodId_idx" ON "theses"("periodId");

-- CreateIndex
CREATE INDEX "theses_instructorId_idx" ON "theses"("instructorId");

-- CreateIndex
CREATE INDEX "theses_status_idx" ON "theses"("status");

-- CreateIndex
CREATE INDEX "theses_periodId_status_idx" ON "theses"("periodId", "status");

-- CreateIndex
CREATE INDEX "theses_periodId_enrollmentStatus_idx" ON "theses"("periodId", "enrollmentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "theses_periodId_studentId_key" ON "theses"("periodId", "studentId");

-- CreateIndex
CREATE INDEX "thesis_submissions_thesisId_idx" ON "thesis_submissions"("thesisId");

-- CreateIndex
CREATE UNIQUE INDEX "domains_name_key" ON "domains"("name");

-- CreateIndex
CREATE UNIQUE INDEX "domain_groups_name_key" ON "domain_groups"("name");

-- CreateIndex
CREATE UNIQUE INDEX "thesis_reviewers_thesisId_key" ON "thesis_reviewers"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_reviewers_reviewerId_idx" ON "thesis_reviewers"("reviewerId");

-- CreateIndex
CREATE INDEX "thesis_reviewers_thesisId_idx" ON "thesis_reviewers"("thesisId");

-- CreateIndex
CREATE INDEX "defense_councils_periodId_idx" ON "defense_councils"("periodId");

-- CreateIndex
CREATE INDEX "council_members_userId_idx" ON "council_members"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "council_members_councilId_userId_key" ON "council_members"("councilId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "council_members_councilId_position_key" ON "council_members"("councilId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "defense_council_theses_thesisId_key" ON "defense_council_theses"("thesisId");

-- CreateIndex
CREATE INDEX "defense_council_theses_councilId_idx" ON "defense_council_theses"("councilId");

-- CreateIndex
CREATE UNIQUE INDEX "defense_council_theses_councilId_thesisId_key" ON "defense_council_theses"("councilId", "thesisId");

-- CreateIndex
CREATE INDEX "thesis_grades_thesisId_idx" ON "thesis_grades"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_grades_graderId_idx" ON "thesis_grades"("graderId");

-- CreateIndex
CREATE UNIQUE INDEX "thesis_grades_thesisId_gradeType_graderId_key" ON "thesis_grades"("thesisId", "gradeType", "graderId");

-- CreateIndex
CREATE INDEX "council_grade_criteria_thesisGradeId_idx" ON "council_grade_criteria"("thesisGradeId");

-- CreateIndex
CREATE UNIQUE INDEX "council_grade_criteria_thesisGradeId_criterionIndex_key" ON "council_grade_criteria"("thesisGradeId", "criterionIndex");

-- CreateIndex
CREATE INDEX "course_enrollments_studentId_idx" ON "course_enrollments"("studentId");

-- CreateIndex
CREATE INDEX "course_enrollments_batchId_idx" ON "course_enrollments"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "course_enrollments_periodId_courseType_studentId_key" ON "course_enrollments"("periodId", "courseType", "studentId");

-- CreateIndex
CREATE INDEX "enrollment_batches_periodId_courseType_idx" ON "enrollment_batches"("periodId", "courseType");

-- CreateIndex
CREATE INDEX "verification_discrepancies_periodId_courseType_idx" ON "verification_discrepancies"("periodId", "courseType");

-- CreateIndex
CREATE INDEX "verification_discrepancies_status_idx" ON "verification_discrepancies"("status");

-- CreateIndex
CREATE INDEX "verification_discrepancies_discrepancyType_idx" ON "verification_discrepancies"("discrepancyType");

-- CreateIndex
CREATE INDEX "verification_discrepancies_periodId_status_idx" ON "verification_discrepancies"("periodId", "status");

-- CreateIndex
CREATE INDEX "batch_credit_requirements_batchYear_idx" ON "batch_credit_requirements"("batchYear");

-- CreateIndex
CREATE INDEX "batch_credit_requirements_major_idx" ON "batch_credit_requirements"("major");

-- CreateIndex
CREATE UNIQUE INDEX "batch_credit_requirements_batchYear_major_key" ON "batch_credit_requirements"("batchYear", "major");

-- CreateIndex
CREATE INDEX "notifications_userId_isRead_idx" ON "notifications"("userId", "isRead");

-- CreateIndex
CREATE INDEX "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_type_idx" ON "notifications"("type");

-- CreateIndex
CREATE INDEX "verification_batches_periodId_idx" ON "verification_batches"("periodId");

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
ALTER TABLE "pre_theses" ADD CONSTRAINT "pre_theses_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_theses" ADD CONSTRAINT "pre_theses_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_theses" ADD CONSTRAINT "pre_theses_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "pre_thesis_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_theses" ADD CONSTRAINT "pre_theses_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "pre_thesis_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_submissions" ADD CONSTRAINT "pre_thesis_submissions_preThesisId_fkey" FOREIGN KEY ("preThesisId") REFERENCES "pre_theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_topic_registration_forms" ADD CONSTRAINT "thesis_topic_registration_forms_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_submissions" ADD CONSTRAINT "thesis_submissions_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "domain_group_members" ADD CONSTRAINT "domain_group_members_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "domain_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "domain_group_members" ADD CONSTRAINT "domain_group_members_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_domains" ADD CONSTRAINT "instructor_domains_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instructor_domains" ADD CONSTRAINT "instructor_domains_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topic_template_domains" ADD CONSTRAINT "pre_thesis_topic_template_domains_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "pre_thesis_topic_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topic_template_domains" ADD CONSTRAINT "pre_thesis_topic_template_domains_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topic_domains" ADD CONSTRAINT "pre_thesis_topic_domains_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "pre_thesis_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_thesis_topic_domains" ADD CONSTRAINT "pre_thesis_topic_domains_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_domains" ADD CONSTRAINT "thesis_domains_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_domains" ADD CONSTRAINT "thesis_domains_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_reviewers" ADD CONSTRAINT "thesis_reviewers_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_reviewers" ADD CONSTRAINT "thesis_reviewers_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "defense_councils" ADD CONSTRAINT "defense_councils_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_members" ADD CONSTRAINT "council_members_councilId_fkey" FOREIGN KEY ("councilId") REFERENCES "defense_councils"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_members" ADD CONSTRAINT "council_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "defense_council_theses" ADD CONSTRAINT "defense_council_theses_councilId_fkey" FOREIGN KEY ("councilId") REFERENCES "defense_councils"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "defense_council_theses" ADD CONSTRAINT "defense_council_theses_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_grades" ADD CONSTRAINT "thesis_grades_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thesis_grades" ADD CONSTRAINT "thesis_grades_graderId_fkey" FOREIGN KEY ("graderId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "council_grade_criteria" ADD CONSTRAINT "council_grade_criteria_thesisGradeId_fkey" FOREIGN KEY ("thesisGradeId") REFERENCES "thesis_grades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_batches" ADD CONSTRAINT "verification_batches_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;
