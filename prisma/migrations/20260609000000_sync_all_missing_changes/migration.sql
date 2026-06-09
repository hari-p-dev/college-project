-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CourseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DepartmentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "Eligibility" AS ENUM ('STUDENT_ONLY', 'PARENT_ONLY', 'TEACHER_ONLY', 'ALL');

-- CreateEnum
CREATE TYPE "ExamSessionStatus" AS ENUM ('REGISTERED', 'IN_PROGRESS', 'COMPLETED', 'AUTO_FAILED', 'FLAGGED', 'REVIEWED');

-- CreateEnum
CREATE TYPE "ExamViolationType" AS ENUM ('TAB_SWITCH', 'FULLSCREEN_EXIT', 'WINDOW_BLUR', 'FACE_ABSENT', 'MULTIPLE_FACES', 'CLIPBOARD_USE', 'DEVTOOLS_OPEN', 'PRINT_ATTEMPT', 'KEYBOARD_SHORTCUT', 'GAZE_AWAY');

-- CreateEnum
CREATE TYPE "RosterType" AS ENUM ('WEEKLY', 'ONE_TIME');

-- CreateEnum
CREATE TYPE "SubscriptionPlan" AS ENUM ('STARTER', 'PROFESSIONAL', 'ENTERPRISE');

-- CreateEnum
CREATE TYPE "TrainingMode" AS ENUM ('ONLINE', 'OFFLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE', 'REJECTED', 'SUSPENDED');

-- AlterEnum: Add new values to EnrollmentStatus
ALTER TYPE "EnrollmentStatus" ADD VALUE 'PENDING';
ALTER TYPE "EnrollmentStatus" ADD VALUE 'WAITLISTED';

-- AlterEnum: Add new values to UserRole
ALTER TYPE "UserRole" ADD VALUE 'BRANCH_ADMIN';
ALTER TYPE "UserRole" ADD VALUE 'TEACHER';
ALTER TYPE "UserRole" ADD VALUE 'PARENT';

-- AlterTable: users - add missing columns
ALTER TABLE "users" ADD COLUMN "branchId" TEXT;
ALTER TABLE "users" ADD COLUMN "createdBy" TEXT;
ALTER TABLE "users" ADD COLUMN "departmentId" TEXT;
ALTER TABLE "users" ADD COLUMN "otpExpiresAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "requiresPasswordReset" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable: branches - add missing columns
ALTER TABLE "branches" ADD COLUMN "email" TEXT;
ALTER TABLE "branches" ADD COLUMN "phone" TEXT;
ALTER TABLE "branches" ADD COLUMN "rejectionRemarks" TEXT;
ALTER TABLE "branches" ADD COLUMN "status" "TenantStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable: courses - add missing columns
ALTER TABLE "courses" ADD COLUMN "branchId" TEXT;
ALTER TABLE "courses" ADD COLUMN "createdBy" TEXT;
ALTER TABLE "courses" ADD COLUMN "deactivatedBySuperAdmin" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "courses" ADD COLUMN "deactivationRemarks" TEXT;
ALTER TABLE "courses" ADD COLUMN "departmentId" TEXT;
ALTER TABLE "courses" ADD COLUMN "durationDays" INTEGER;
ALTER TABLE "courses" ADD COLUMN "eligibility" "Eligibility" NOT NULL DEFAULT 'ALL';
ALTER TABLE "courses" ADD COLUMN "maxAge" INTEGER;
ALTER TABLE "courses" ADD COLUMN "maxStudents" INTEGER;
ALTER TABLE "courses" ADD COLUMN "minAge" INTEGER;
ALTER TABLE "courses" ADD COLUMN "rejectionRemarks" TEXT;
ALTER TABLE "courses" ADD COLUMN "status" "CourseStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "courses" ADD COLUMN "trainingMode" "TrainingMode" NOT NULL DEFAULT 'ONLINE';

-- AlterTable: lessons - add proctoring columns
ALTER TABLE "lessons" ADD COLUMN "examMaxAttempts" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "lessons" ADD COLUMN "examPassScore" INTEGER NOT NULL DEFAULT 70;
ALTER TABLE "lessons" ADD COLUMN "examTimeLimit" INTEGER;
ALTER TABLE "lessons" ADD COLUMN "isProctoredExam" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: rosters - restructure
ALTER TABLE "rosters" DROP COLUMN IF EXISTS "branchName";
ALTER TABLE "rosters" ADD COLUMN "branchId" TEXT;
ALTER TABLE "rosters" ADD COLUMN "createdBy" TEXT;
ALTER TABLE "rosters" ADD COLUMN "type" "RosterType" NOT NULL DEFAULT 'WEEKLY';

-- AlterTable: students - add branchId
ALTER TABLE "students" ADD COLUMN "branchId" TEXT;

-- AlterTable: tenants - add subscriptionPlan
ALTER TABLE "tenants" ADD COLUMN "subscriptionPlan" "SubscriptionPlan";

-- AlterTable: payments - add courseId
ALTER TABLE "payments" ADD COLUMN "courseId" TEXT;

-- CreateTable: departments
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "deptCode" TEXT NOT NULL,
    "managerName" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "status" "DepartmentStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable: instructor_branches
CREATE TABLE "instructor_branches" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "departmentId" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable: exam_sessions
CREATE TABLE "exam_sessions" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "status" "ExamSessionStatus" NOT NULL DEFAULT 'REGISTERED',
    "score" INTEGER,
    "totalQuestions" INTEGER,
    "passed" BOOLEAN,
    "integrityScore" DOUBLE PRECISION,
    "violationCount" INTEGER NOT NULL DEFAULT 0,
    "violations" JSONB NOT NULL DEFAULT '[]',
    "autoFailed" BOOLEAN NOT NULL DEFAULT false,
    "registrationPhoto" TEXT,
    "webcamSnapshots" JSONB NOT NULL DEFAULT '[]',
    "browserInfo" TEXT,
    "ipAddress" TEXT,
    "timeElapsedSecs" INTEGER,
    "reviewedBy" TEXT,
    "reviewNotes" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "completedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: instructor_applications
CREATE TABLE "instructor_applications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "linkedinUrl" TEXT,
    "experience" TEXT NOT NULL,
    "certifications" TEXT,
    "resumeUrl" TEXT,
    "courseTitle" TEXT NOT NULL,
    "courseDescription" TEXT NOT NULL,
    "courseCategory" TEXT NOT NULL,
    "courseDuration" TEXT NOT NULL,
    "courseFee" DOUBLE PRECISION NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionRemarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "instructor_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable: retest_authorizations
CREATE TABLE "retest_authorizations" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "authorized" BOOLEAN NOT NULL DEFAULT true,
    "grantedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retest_authorizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable: parent_students
CREATE TABLE "parent_students" (
    "id" TEXT NOT NULL,
    "parentUserId" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "relationship" TEXT NOT NULL DEFAULT 'PARENT',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_students_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: departments
CREATE UNIQUE INDEX "departments_tenantId_deptCode_key" ON "departments"("tenantId", "deptCode");
CREATE INDEX "departments_branchId_idx" ON "departments"("branchId");
CREATE INDEX "departments_tenantId_idx" ON "departments"("tenantId");

-- CreateIndex: instructor_branches
CREATE UNIQUE INDEX "instructor_branches_userId_branchId_key" ON "instructor_branches"("userId", "branchId");
CREATE INDEX "instructor_branches_userId_idx" ON "instructor_branches"("userId");
CREATE INDEX "instructor_branches_branchId_idx" ON "instructor_branches"("branchId");

-- CreateIndex: exam_sessions
CREATE INDEX "exam_sessions_studentId_idx" ON "exam_sessions"("studentId");
CREATE INDEX "exam_sessions_lessonId_idx" ON "exam_sessions"("lessonId");
CREATE INDEX "exam_sessions_tenantId_idx" ON "exam_sessions"("tenantId");
CREATE INDEX "exam_sessions_status_idx" ON "exam_sessions"("status");

-- CreateIndex: instructor_applications
CREATE INDEX "instructor_applications_tenantId_status_idx" ON "instructor_applications"("tenantId", "status");
CREATE INDEX "instructor_applications_email_idx" ON "instructor_applications"("email");

-- CreateIndex: retest_authorizations
CREATE UNIQUE INDEX "retest_authorizations_studentId_lessonId_key" ON "retest_authorizations"("studentId", "lessonId");
CREATE INDEX "retest_authorizations_studentId_idx" ON "retest_authorizations"("studentId");
CREATE INDEX "retest_authorizations_lessonId_idx" ON "retest_authorizations"("lessonId");

-- CreateIndex: parent_students
CREATE UNIQUE INDEX "parent_students_parentUserId_studentUserId_key" ON "parent_students"("parentUserId", "studentUserId");
CREATE INDEX "parent_students_parentUserId_idx" ON "parent_students"("parentUserId");
CREATE INDEX "parent_students_studentUserId_idx" ON "parent_students"("studentUserId");

-- CreateIndex: branches
CREATE INDEX "branches_status_idx" ON "branches"("status");

-- CreateIndex: courses
CREATE INDEX "courses_branchId_idx" ON "courses"("branchId");
CREATE INDEX "courses_departmentId_idx" ON "courses"("departmentId");
CREATE INDEX "courses_status_idx" ON "courses"("status");

-- CreateIndex: enrollments
CREATE UNIQUE INDEX "enrollments_studentId_courseId_status_key" ON "enrollments"("studentId", "courseId", "status");

-- CreateIndex: users
CREATE INDEX "users_branchId_idx" ON "users"("branchId");
CREATE INDEX "users_departmentId_idx" ON "users"("departmentId");

-- CreateIndex: rosters
CREATE INDEX "rosters_branchId_idx" ON "rosters"("branchId");

-- CreateIndex: students
CREATE INDEX "students_branchId_idx" ON "students"("branchId");

-- AddForeignKey: users
ALTER TABLE "users" ADD CONSTRAINT "users_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "users_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: departments
ALTER TABLE "departments" ADD CONSTRAINT "departments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "departments" ADD CONSTRAINT "departments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: courses
ALTER TABLE "courses" ADD CONSTRAINT "courses_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "courses" ADD CONSTRAINT "courses_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "courses" ADD CONSTRAINT "courses_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: instructor_branches
ALTER TABLE "instructor_branches" ADD CONSTRAINT "instructor_branches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "instructor_branches" ADD CONSTRAINT "instructor_branches_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "instructor_branches" ADD CONSTRAINT "instructor_branches_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: exam_sessions
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: instructor_applications
ALTER TABLE "instructor_applications" ADD CONSTRAINT "instructor_applications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: retest_authorizations
ALTER TABLE "retest_authorizations" ADD CONSTRAINT "retest_authorizations_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "retest_authorizations" ADD CONSTRAINT "retest_authorizations_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: parent_students
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_parentUserId_fkey" FOREIGN KEY ("parentUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_studentUserId_fkey" FOREIGN KEY ("studentUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: rosters
ALTER TABLE "rosters" ADD CONSTRAINT "rosters_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "rosters" ADD CONSTRAINT "rosters_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: students
ALTER TABLE "students" ADD CONSTRAINT "students_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: payments
ALTER TABLE "payments" ADD CONSTRAINT "payments_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
