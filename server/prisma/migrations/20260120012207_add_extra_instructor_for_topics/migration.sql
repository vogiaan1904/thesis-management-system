-- AlterTable
ALTER TABLE "periods" RENAME CONSTRAINT "semesters_pkey" TO "periods_pkey";

-- AlterTable
ALTER TABLE "topic_templates" ADD COLUMN     "extraInstructors" JSONB;

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "extraInstructors" JSONB;

-- RenameIndex
ALTER INDEX "semesters_code_key" RENAME TO "periods_code_key";
