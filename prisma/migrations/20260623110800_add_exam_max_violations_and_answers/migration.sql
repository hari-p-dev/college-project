-- AlterTable
ALTER TABLE "lessons" ADD COLUMN "examMaxViolations" INTEGER NOT NULL DEFAULT 3;

-- AlterTable
ALTER TABLE "exam_sessions" ADD COLUMN "answers" JSONB;
