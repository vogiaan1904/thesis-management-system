/*
  Warnings:

  - The values [DCLV,DACN,DAMHKTMT] on the enum `TopicType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "TopicType_new" AS ENUM ('LVTN', 'DATN');
ALTER TABLE "pre_thesis_topic_templates" ALTER COLUMN "topicType" TYPE "TopicType_new" USING ("topicType"::text::"TopicType_new");
ALTER TABLE "pre_thesis_topics" ALTER COLUMN "topicType" TYPE "TopicType_new" USING ("topicType"::text::"TopicType_new");
ALTER TYPE "TopicType" RENAME TO "TopicType_old";
ALTER TYPE "TopicType_new" RENAME TO "TopicType";
DROP TYPE "TopicType_old";
COMMIT;
