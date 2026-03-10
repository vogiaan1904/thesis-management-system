/*
  Warnings:

  - You are about to drop the column `titleEn` on the `pre_thesis_topic_templates` table. All the data in the column will be lost.
  - You are about to drop the column `titleVn` on the `pre_thesis_topic_templates` table. All the data in the column will be lost.
  - You are about to drop the column `titleEn` on the `pre_thesis_topics` table. All the data in the column will be lost.
  - You are about to drop the column `titleVn` on the `pre_thesis_topics` table. All the data in the column will be lost.
  - Added the required column `title` to the `pre_thesis_topic_templates` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `pre_thesis_topics` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "pre_thesis_topic_templates" DROP COLUMN "titleEn",
DROP COLUMN "titleVn",
ADD COLUMN     "title" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "pre_thesis_topics" DROP COLUMN "titleEn",
DROP COLUMN "titleVn",
ADD COLUMN     "title" TEXT NOT NULL;
