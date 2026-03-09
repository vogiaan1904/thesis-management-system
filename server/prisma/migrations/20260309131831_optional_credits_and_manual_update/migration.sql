-- AlterEnum
ALTER TYPE "PreThesisApplicationStatus" ADD VALUE 'PENDING_CREDIT_UPDATE';

-- AlterEnum
ALTER TYPE "ThesisEnrollmentStatus" ADD VALUE 'PENDING_CREDIT_UPDATE';

-- AlterTable
ALTER TABLE "course_enrollments" ALTER COLUMN "credits" DROP NOT NULL;
