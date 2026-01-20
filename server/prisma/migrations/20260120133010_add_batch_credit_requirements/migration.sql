-- CreateTable
CREATE TABLE "batch_credit_requirements" (
    "id" TEXT NOT NULL,
    "batchYear" INTEGER NOT NULL,
    "major" TEXT NOT NULL,
    "program" TEXT NOT NULL,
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

-- CreateIndex
CREATE INDEX "batch_credit_requirements_batchYear_idx" ON "batch_credit_requirements"("batchYear");

-- CreateIndex
CREATE INDEX "batch_credit_requirements_major_idx" ON "batch_credit_requirements"("major");

-- CreateIndex
CREATE UNIQUE INDEX "batch_credit_requirements_batchYear_major_program_key" ON "batch_credit_requirements"("batchYear", "major", "program");
