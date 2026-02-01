/*
  Warnings:

  - You are about to drop the `pre_thesis_application_forms` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "pre_thesis_application_forms" DROP CONSTRAINT "pre_thesis_application_forms_applicationId_fkey";

-- DropTable
DROP TABLE "pre_thesis_application_forms";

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

-- CreateIndex
CREATE UNIQUE INDEX "thesis_topic_registration_forms_thesisId_key" ON "thesis_topic_registration_forms"("thesisId");

-- CreateIndex
CREATE INDEX "thesis_topic_registration_forms_thesisId_idx" ON "thesis_topic_registration_forms"("thesisId");

-- AddForeignKey
ALTER TABLE "thesis_topic_registration_forms" ADD CONSTRAINT "thesis_topic_registration_forms_thesisId_fkey" FOREIGN KEY ("thesisId") REFERENCES "theses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
