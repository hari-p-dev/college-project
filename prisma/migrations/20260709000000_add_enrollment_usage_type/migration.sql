-- CreateEnum
CREATE TYPE "UsageType" AS ENUM ('SELF', 'ASSIGNED');

-- AlterTable: Add usageType to enrollments
ALTER TABLE "enrollments" ADD COLUMN "usageType" "UsageType";
