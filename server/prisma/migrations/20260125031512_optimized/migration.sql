/*
  Warnings:

  - A unique constraint covering the columns `[periodId,student1Id]` on the table `theses` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "theses" DROP CONSTRAINT "theses_student1Id_fkey";

-- DropForeignKey
ALTER TABLE "theses" DROP CONSTRAINT "theses_student2Id_fkey";

-- CreateIndex
CREATE INDEX "registrations_periodId_status_idx" ON "registrations"("periodId", "status");

-- CreateIndex
CREATE INDEX "theses_periodId_status_idx" ON "theses"("periodId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "theses_periodId_student1Id_key" ON "theses"("periodId", "student1Id");

-- CreateIndex
CREATE INDEX "topics_periodId_status_idx" ON "topics"("periodId", "status");

-- CreateIndex
CREATE INDEX "topics_periodId_topicType_idx" ON "topics"("periodId", "topicType");

-- CreateIndex
CREATE INDEX "verification_discrepancies_periodId_status_idx" ON "verification_discrepancies"("periodId", "status");

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_student1Id_fkey" FOREIGN KEY ("student1Id") REFERENCES "users"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_student2Id_fkey" FOREIGN KEY ("student2Id") REFERENCES "users"("userId") ON DELETE SET NULL ON UPDATE CASCADE;
