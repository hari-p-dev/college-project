-- Safe rename: no data loss

-- 1. Rename enum value QUIZ -> MCQ
ALTER TYPE "LessonType" RENAME VALUE 'QUIZ' TO 'MCQ';

-- 2. Rename column on enrollments (data preserved)
ALTER TABLE "enrollments" RENAME COLUMN "quizAverageScore" TO "mcqAverageScore";

-- 3. Drop FK constraints before renaming tables/columns
ALTER TABLE "quiz_questions" DROP CONSTRAINT "quiz_questions_quizId_fkey";
ALTER TABLE "quizzes" DROP CONSTRAINT "quizzes_lessonId_fkey";

-- 4. Rename quizzes -> mcqs
ALTER TABLE "quizzes" RENAME TO "mcqs";
ALTER TABLE "mcqs" RENAME CONSTRAINT "quizzes_pkey" TO "mcqs_pkey";
ALTER INDEX "quizzes_lessonId_key" RENAME TO "mcqs_lessonId_key";

-- 5. Rename quiz_questions -> mcq_questions
ALTER TABLE "quiz_questions" RENAME TO "mcq_questions";
ALTER TABLE "mcq_questions" RENAME CONSTRAINT "quiz_questions_pkey" TO "mcq_questions_pkey";

-- 6. Rename quizId -> mcqId column
ALTER TABLE "mcq_questions" RENAME COLUMN "quizId" TO "mcqId";

-- 7. Rename index on mcqId
ALTER INDEX "quiz_questions_quizId_idx" RENAME TO "mcq_questions_mcqId_idx";

-- 8. Re-add FK constraints with new names
ALTER TABLE "mcqs" ADD CONSTRAINT "mcqs_lessonId_fkey"
  FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mcq_questions" ADD CONSTRAINT "mcq_questions_mcqId_fkey"
  FOREIGN KEY ("mcqId") REFERENCES "mcqs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

