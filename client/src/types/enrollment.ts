/**
 * Course type enum for pre-thesis vs thesis
 */
export type CourseType = 'PRE_THESIS' | 'THESIS';

/**
 * Enrollment record from EDUSoft Excel
 */
export interface CourseEnrollment {
  id: string;
  periodId: string;
  courseType: CourseType;
  studentId: string;
  studentName: string;
  credits: number | null;
  major: string;
  program: string;
  batchId: string;
  createdAt: string;
}

/**
 * Excel upload batch tracking
 */
export interface EnrollmentBatch {
  id: string;
  periodId: string;
  courseType: CourseType;
  fileName: string;
  fileUrl: string;
  uploadedBy: string;
  uploadedAt: string;
  totalStudents: number;
  processedAt?: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
}

/**
 * Discrepancy types
 */
export type DiscrepancyType =
  | 'STUDENT_IN_EDUSOFT_NOT_TMS'
  | 'STUDENT_IN_TMS_NOT_EDUSOFT';

export type DiscrepancyStatus = 'PENDING' | 'RESOLVED' | 'IGNORED';

/**
 * Action taken when resolving a discrepancy
 */
export type DiscrepancyAction =
  | 'RESOLVE'              // Simple resolve with note (Type A)
  | 'IGNORE'               // Mark as not important (Type A)
  | 'REMOVE_APPLICATION'   // Revoke linked application/enrollment (Type B)
  | 'GRANT_EXEMPTION'      // Revert linked entity to pre-verification status (Type B)
  | 'AWAITING_STUDENT';    // Admin contacted student, waiting for action (Type B)

/**
 * Verification discrepancy tracking
 */
export interface VerificationDiscrepancy {
  id: string;
  periodId: string;
  courseType: CourseType;
  batchId: string;
  discrepancyType: DiscrepancyType;
  studentId: string;
  studentName: string;
  relatedEntityId?: string; // Registration ID or Thesis ID
  status: DiscrepancyStatus;
  action?: DiscrepancyAction;
  resolution?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

/**
 * Discrepancy statistics
 */
export interface DiscrepancyStatistics {
  total: number;
  typeA: number; // STUDENT_IN_EDUSOFT_NOT_TMS
  typeB: number; // STUDENT_IN_TMS_NOT_EDUSOFT
  pending: number;
  resolved: number;
  ignored: number;
}

/**
 * Paginated response wrapper for enrollment/discrepancy endpoints
 */
export interface EnrollmentPaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
