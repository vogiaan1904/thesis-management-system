/*
  Warnings:

  - You are about to drop the column `baseFormPath` on the `registration_forms` table. All the data in the column will be lost.
  - You are about to drop the column `finalFormPath` on the `registration_forms` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "registration_forms" DROP COLUMN "baseFormPath",
DROP COLUMN "finalFormPath";
