/*
  Warnings:

  - You are about to drop the column `program` on the `batch_credit_requirements` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[batchYear,major]` on the table `batch_credit_requirements` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "batch_credit_requirements_batchYear_major_program_key";

-- AlterTable
ALTER TABLE "batch_credit_requirements" DROP COLUMN "program";

-- CreateIndex
CREATE UNIQUE INDEX "batch_credit_requirements_batchYear_major_key" ON "batch_credit_requirements"("batchYear", "major");
