/*
  Warnings:

  - You are about to drop the column `studentSignaturePath` on the `thesis_topic_registration_forms` table. All the data in the column will be lost.
  - You are about to drop the column `studentSignedAt` on the `thesis_topic_registration_forms` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "thesis_topic_registration_forms" DROP COLUMN "studentSignaturePath",
DROP COLUMN "studentSignedAt",
ADD COLUMN     "student1SignaturePath" TEXT,
ADD COLUMN     "student1SignedAt" TIMESTAMP(3),
ADD COLUMN     "student2SignaturePath" TEXT,
ADD COLUMN     "student2SignedAt" TIMESTAMP(3);
