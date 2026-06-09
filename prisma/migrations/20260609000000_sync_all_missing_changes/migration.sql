-- Idempotent migration: uses IF NOT EXISTS to handle partially migrated databases

-- CreateEnum (safe: will skip if already exists)
DO $$ BEGIN CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "CourseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "DepartmentStatus" AS ENUM ('ACTIVE', 'INACTIVE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "Eligibility" AS ENUM ('STUDENT_ONLY', 'PARENT_ONLY', 'TEACHER_ONLY', 'ALL'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExamSessionStatus" AS ENUM ('REGISTERED', 'IN_PROGRESS', 'COMPLETED', 'AUTO_FAILED', 'FLAGGED', 'REVIEWED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExamViolationType" AS ENUM ('TAB_SWITCH', 'FULLSCREEN_EXIT', 'WINDOW_BLUR', 'FACE_ABSENT', 'MULTIPLE_FACES', 'CLIPBOARD_USE', 'DEVTOOLS_OPEN', 'PRINT_ATTEMPT', 'KEYBOARD_SHORTCUT', 'GAZE_AWAY'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "RosterType" AS ENUM ('WEEKLY', 'ONE_TIME'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SubscriptionPlan" AS ENUM ('STARTER', 'PROFESSIONAL', 'ENTERPRISE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TrainingMode" AS ENUM ('ONLINE', 'OFFLINE', 'HYBRID'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE', 'REJECTED', 'SUSPENDED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AlterEnum: Add new values (safe: skips if already exists)
DO $$ BEGIN ALTER TYPE "EnrollmentStatus" ADD VALUE 'PENDING'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TYPE "EnrollmentStatus" ADD VALUE 'WAITLISTED'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TYPE "UserRole" ADD VALUE 'BRANCH_ADMIN'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TYPE "UserRole" ADD VALUE 'TEACHER'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TYPE "UserRole" ADD VALUE 'PARENT'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AlterTable: users
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "branchId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "createdBy" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "otpExpiresAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "requiresPasswordReset" BOOLEAN NOT NULL DEFAULT false;
DO $$ BEGIN ALTER TABLE "users" ADD COLUMN "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- AlterTable: branches
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "rejectionRemarks" TEXT;
DO $$ BEGIN ALTER TABLE "branches" ADD COLUMN "status" "TenantStatus" NOT NULL DEFAULT 'PENDING'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- AlterTable: courses
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "branchId" TEXT;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "createdBy" TEXT;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "deactivatedBySuperAdmin" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "deactivationRemarks" TEXT;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "durationDays" INTEGER;
DO $$ BEGIN ALTER TABLE "courses" ADD COLUMN "eligibility" "Eligibility" NOT NULL DEFAULT 'ALL'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "maxAge" INTEGER;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "maxStudents" INTEGER;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "minAge" INTEGER;
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "rejectionRemarks" TEXT;
DO $$ BEGIN ALTER TABLE "courses" ADD COLUMN "status" "CourseStatus" NOT NULL DEFAULT 'PENDING'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "courses" ADD COLUMN "trainingMode" "TrainingMode" NOT NULL DEFAULT 'ONLINE'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- AlterTable: lessons
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "examMaxAttempts" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "examPassScore" INTEGER NOT NULL DEFAULT 70;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "examTimeLimit" INTEGER;
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "isProctoredExam" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: rosters
ALTER TABLE "rosters" DROP COLUMN IF EXISTS "branchName";
ALTER TABLE "rosters" ADD COLUMN IF NOT EXISTS "branchId" TEXT;
ALTER TABLE "rosters" ADD COLUMN IF NOT EXISTS "createdBy" TEXT;
DO $$ BEGIN ALTER TABLE "rosters" ADD COLUMN "type" "RosterType" NOT NULL DEFAULT 'WEEKLY'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- AlterTable: students
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "branchId" TEXT;

-- AlterTable: tenants
DO $$ BEGIN ALTER TABLE "tenants" ADD COLUMN "subscriptionPlan" "SubscriptionPlan"; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- AlterTable: payments
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "courseId" TEXT;

-- CreateTable: departments
CREATE TABLE IF NOT EXISTS "departments" (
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
CREATE TABLE IF NOT EXISTS "instructor_branches" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "departmentId" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instructor_branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable: exam_sessions
CREATE TABLE IF NOT EXISTS "exam_sessions" (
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
CREATE TABLE IF NOT EXISTS "instructor_applications" (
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
CREATE TABLE IF NOT EXISTS "retest_authorizations" (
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
CREATE TABLE IF NOT EXISTS "parent_students" (
    "id" TEXT NOT NULL,
    "parentUserId" TEXT NOT NULL,
    "studentUserId" TEXT NOT NULL,
    "relationship" TEXT NOT NULL DEFAULT 'PARENT',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "parent_students_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (using IF NOT EXISTS where possible)
CREATE UNIQUE INDEX IF NOT EXISTS "departments_tenantId_deptCode_key" ON "departments"("tenantId", "deptCode");
CREATE INDEX IF NOT EXISTS "departments_branchId_idx" ON "departments"("branchId");
CREATE INDEX IF NOT EXISTS "departments_tenantId_idx" ON "departments"("tenantId");

CREATE UNIQUE INDEX IF NOT EXISTS "instructor_branches_userId_branchId_key" ON "instructor_branches"("userId", "branchId");
CREATE INDEX IF NOT EXISTS "instructor_branches_userId_idx" ON "instructor_branches"("userId");
CREATE INDEX IF NOT EXISTS "instructor_branches_branchId_idx" ON "instructor_branches"("branchId");

CREATE INDEX IF NOT EXISTS "exam_sessions_studentId_idx" ON "exam_sessions"("studentId");
CREATE INDEX IF NOT EXISTS "exam_sessions_lessonId_idx" ON "exam_sessions"("lessonId");
CREATE INDEX IF NOT EXISTS "exam_sessions_tenantId_idx" ON "exam_sessions"("tenantId");
CREATE INDEX IF NOT EXISTS "exam_sessions_status_idx" ON "exam_sessions"("status");

CREATE INDEX IF NOT EXISTS "instructor_applications_tenantId_status_idx" ON "instructor_applications"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "instructor_applications_email_idx" ON "instructor_applications"("email");

CREATE UNIQUE INDEX IF NOT EXISTS "retest_authorizations_studentId_lessonId_key" ON "retest_authorizations"("studentId", "lessonId");
CREATE INDEX IF NOT EXISTS "retest_authorizations_studentId_idx" ON "retest_authorizations"("studentId");
CREATE INDEX IF NOT EXISTS "retest_authorizations_lessonId_idx" ON "retest_authorizations"("lessonId");

CREATE UNIQUE INDEX IF NOT EXISTS "parent_students_parentUserId_studentUserId_key" ON "parent_students"("parentUserId", "studentUserId");
CREATE INDEX IF NOT EXISTS "parent_students_parentUserId_idx" ON "parent_students"("parentUserId");
CREATE INDEX IF NOT EXISTS "parent_students_studentUserId_idx" ON "parent_students"("studentUserId");

CREATE INDEX IF NOT EXISTS "branches_status_idx" ON "branches"("status");

CREATE INDEX IF NOT EXISTS "courses_branchId_idx" ON "courses"("branchId");
CREATE INDEX IF NOT EXISTS "courses_departmentId_idx" ON "courses"("departmentId");
CREATE INDEX IF NOT EXISTS "courses_status_idx" ON "courses"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "enrollments_studentId_courseId_status_key" ON "enrollments"("studentId", "courseId", "status");

CREATE INDEX IF NOT EXISTS "users_branchId_idx" ON "users"("branchId");
CREATE INDEX IF NOT EXISTS "users_departmentId_idx" ON "users"("departmentId");

CREATE INDEX IF NOT EXISTS "rosters_branchId_idx" ON "rosters"("branchId");

CREATE INDEX IF NOT EXISTS "students_branchId_idx" ON "students"("branchId");

-- AddForeignKey (safe: skip if already exists)
DO $$ BEGIN ALTER TABLE "users" ADD CONSTRAINT "users_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "users" ADD CONSTRAINT "users_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "departments" ADD CONSTRAINT "departments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "departments" ADD CONSTRAINT "departments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "courses" ADD CONSTRAINT "courses_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "courses" ADD CONSTRAINT "courses_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "courses" ADD CONSTRAINT "courses_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "instructor_branches" ADD CONSTRAINT "instructor_branches_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "instructor_branches" ADD CONSTRAINT "instructor_branches_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "instructor_branches" ADD CONSTRAINT "instructor_branches_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "instructor_applications" ADD CONSTRAINT "instructor_applications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "retest_authorizations" ADD CONSTRAINT "retest_authorizations_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "retest_authorizations" ADD CONSTRAINT "retest_authorizations_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_parentUserId_fkey" FOREIGN KEY ("parentUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_studentUserId_fkey" FOREIGN KEY ("studentUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "rosters" ADD CONSTRAINT "rosters_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "rosters" ADD CONSTRAINT "rosters_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "students" ADD CONSTRAINT "students_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "payments" ADD CONSTRAINT "payments_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
