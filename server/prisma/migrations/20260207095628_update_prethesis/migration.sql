/*
  Warnings:

  - You are about to drop the column `teamMember2Id` on the `pre_thesis_applications` table. All the data in the column will be lost.
  - You are about to drop the column `teamMember2Name` on the `pre_thesis_applications` table. All the data in the column will be lost.
  - You are about to drop the column `thesisGoals` on the `pre_thesis_applications` table. All the data in the column will be lost.
  - You are about to drop the column `thesisRequirements` on the `pre_thesis_applications` table. All the data in the column will be lost.
  - You are about to drop the column `thesisTitle` on the `pre_thesis_applications` table. All the data in the column will be lost.
  - You are about to drop the column `transcriptUrl` on the `pre_thesis_applications` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "pre_thesis_applications" DROP COLUMN "teamMember2Id",
DROP COLUMN "teamMember2Name",
DROP COLUMN "thesisGoals",
DROP COLUMN "thesisRequirements",
DROP COLUMN "thesisTitle",
DROP COLUMN "transcriptUrl";
