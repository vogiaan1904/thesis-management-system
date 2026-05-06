/*
  Warnings:

  - You are about to drop the `council_grade_criteria` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "council_grade_criteria" DROP CONSTRAINT "council_grade_criteria_thesisGradeId_fkey";

-- DropTable
DROP TABLE "council_grade_criteria";

-- CreateTable
CREATE TABLE "grade_criteria" (
    "id" TEXT NOT NULL,
    "thesisGradeId" TEXT NOT NULL,
    "criterionIndex" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "grade_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "grade_criteria_thesisGradeId_idx" ON "grade_criteria"("thesisGradeId");

-- CreateIndex
CREATE UNIQUE INDEX "grade_criteria_thesisGradeId_criterionIndex_key" ON "grade_criteria"("thesisGradeId", "criterionIndex");

-- AddForeignKey
ALTER TABLE "grade_criteria" ADD CONSTRAINT "grade_criteria_thesisGradeId_fkey" FOREIGN KEY ("thesisGradeId") REFERENCES "thesis_grades"("id") ON DELETE CASCADE ON UPDATE CASCADE;
