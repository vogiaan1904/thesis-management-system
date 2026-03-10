-- CreateTable
CREATE TABLE "pre_thesis_submissions" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "type" "SubmissionType" NOT NULL,
    "phase" INTEGER NOT NULL,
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

-- CreateIndex
CREATE INDEX "pre_thesis_submissions_applicationId_idx" ON "pre_thesis_submissions"("applicationId");

-- CreateIndex
CREATE INDEX "pre_thesis_submissions_phase_idx" ON "pre_thesis_submissions"("phase");

-- AddForeignKey
ALTER TABLE "pre_thesis_submissions" ADD CONSTRAINT "pre_thesis_submissions_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "pre_thesis_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
