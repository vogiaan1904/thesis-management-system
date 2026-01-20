/*
  Warnings:

  - You are about to drop the column `creditsClaimed` on the `registrations` table. All the data in the column will be lost.
  - You are about to drop the column `creditsVerified` on the `registrations` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "registrations" DROP COLUMN "creditsClaimed",
DROP COLUMN "creditsVerified",
ADD COLUMN     "creditsRequired" INTEGER;
