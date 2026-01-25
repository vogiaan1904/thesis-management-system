/*
  Warnings:

  - Added the required column `student1UserId` to the `theses` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "theses" DROP CONSTRAINT "theses_student1Id_fkey";

-- DropForeignKey
ALTER TABLE "theses" DROP CONSTRAINT "theses_student2Id_fkey";

-- AlterTable
ALTER TABLE "theses" ADD COLUMN     "student1UserId" TEXT NOT NULL,
ADD COLUMN     "student2UserId" TEXT;

-- CreateIndex
CREATE INDEX "theses_student1UserId_idx" ON "theses"("student1UserId");

-- CreateIndex
CREATE INDEX "theses_student2UserId_idx" ON "theses"("student2UserId");

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_student1Id_fkey" FOREIGN KEY ("student1Id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theses" ADD CONSTRAINT "theses_student2Id_fkey" FOREIGN KEY ("student2Id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
