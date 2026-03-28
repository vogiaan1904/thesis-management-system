-- Rename TopicType enum values: LVTN -> THESIS, DATN -> CAPSTONE
ALTER TYPE "TopicType" RENAME VALUE 'LVTN' TO 'THESIS';
ALTER TYPE "TopicType" RENAME VALUE 'DATN' TO 'CAPSTONE';

-- Remove programTypes column from PreThesisTopic
ALTER TABLE "pre_thesis_topics" DROP COLUMN IF EXISTS "programTypes";

-- Remove programTypes column from PreThesisTopicTemplate
ALTER TABLE "pre_thesis_topic_templates" DROP COLUMN IF EXISTS "programTypes";
