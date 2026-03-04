/*
  Warnings:

  - Added the required column `duration` to the `courses` table without a default value. This is not possible if the table is not empty.
  - Added the required column `subcategory` to the `courses` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
DO $$ BEGIN
    ALTER TYPE "TenantStatus" ADD VALUE 'REJECTED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "duration" TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS "subcategory" TEXT NOT NULL DEFAULT '';
