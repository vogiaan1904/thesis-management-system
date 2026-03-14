-- DropIndex (replaced by unique constraint)
DROP INDEX IF EXISTS "course_enrollments_periodId_courseType_idx";

-- Remove duplicate enrollments before adding unique constraint
-- Keep the most recently created record for each (periodId, courseType, studentId)
DELETE FROM "course_enrollments" a
USING "course_enrollments" b
WHERE a."id" < b."id"
  AND a."periodId" = b."periodId"
  AND a."courseType" = b."courseType"
  AND a."studentId" = b."studentId";

-- CreateIndex (unique constraint replaces the old composite index)
CREATE UNIQUE INDEX "course_enrollments_periodId_courseType_studentId_key" ON "course_enrollments"("periodId", "courseType", "studentId");
