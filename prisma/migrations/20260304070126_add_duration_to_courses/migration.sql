/*
  Warnings:

  - Added the required column `duration` to the `courses` table without a default value. This is not possible if the table is not empty.
  - Added the required column `subcategory` to the `courses` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "TenantStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "duration" TEXT NOT NULL,
ADD COLUMN     "subcategory" TEXT NOT NULL;
