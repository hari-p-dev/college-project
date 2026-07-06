export const BCRYPT_ROUNDS = 10;

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  VENDOR: 'VENDOR',
  BRANCH_ADMIN: 'BRANCH_ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  TEACHER: 'TEACHER',
  PARENT: 'PARENT',
  STUDENT: 'STUDENT',
  GUEST_STUDENT: 'GUEST_STUDENT',
} as const;

export const COURSE_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;

export const ELIGIBILITY = {
  STUDENT_ONLY: 'STUDENT_ONLY',
  PARENT_ONLY: 'PARENT_ONLY',
  TEACHER_ONLY: 'TEACHER_ONLY',
  ALL: 'ALL',
} as const;

export const VENDOR_STATUS = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;

export const USER_STATUS = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;

export const DEPARTMENT_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;

export const VENDOR_STATUS_ERRORS: Record<string, string> = {
  [VENDOR_STATUS.PENDING]: 'Your registration is under review. You’ll be able to log in once it’s approved.',
  [VENDOR_STATUS.INACTIVE]: 'Your subscription is inactive. Please contact the Super Admin.',
  [VENDOR_STATUS.SUSPENDED]: 'Vendor account is suspended',
};

export const ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'Invalid email or password. Please try again.',
  VENDOR_NOT_FOUND: 'Vendor not found',
  VENDOR_EMAIL_EXISTS: 'Vendor email already registered',
  VENDOR_USER_EMAIL_EXISTS: 'Vendor user email already registered',
  EMAIL_EXISTS: 'Email already registered',
  VENDOR_USER_NOT_FOUND: 'Vendor user not found',
  STUDENT_NOT_FOUND: 'Student not found',
  STUDENT_PROFILE_NOT_FOUND: 'Student profile not found',
  VENDOR_NOT_ACCEPTING: 'Vendor is not accepting registrations',
  VENDOR_UNAVAILABLE: 'Vendor is currently unavailable',
  SUBSCRIPTION_FEE_REQUIRED: 'Subscription fee is required',
  ACCESS_TOKEN_REQUIRED: 'Access token required',
  INVALID_TOKEN: 'Invalid or expired token',
  INSUFFICIENT_PERMISSIONS: 'Insufficient permissions',
  AUTH_REQUIRED: 'Authentication required',
} as const;
