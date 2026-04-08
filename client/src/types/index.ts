// User Types
export type UserRole = "student" | "instructor" | "admin";

export interface User {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  major?: string;
  program?: string;
}

export interface Student extends User {
  role: "student";
  studentId: string;
  major: string;
  creditsCompleted: number;
  englishProficiency: boolean;
}

export interface Instructor extends User {
  role: "instructor";
  researchAreas: string[];
}

export interface Admin extends User {
  role: "admin";
}

// Registration Type (Pre-Thesis vs Thesis)
export type RegistrationType = "PRE_THESIS_APPLICATION" | "THESIS_REGISTRATION";

// Registration Status Types
export type RegistrationStatus =
  | "PENDING_INSTRUCTOR_REVIEW"
  | "INSTRUCTOR_ACCEPTED"
  | "INSTRUCTOR_DENIED"
  | "VERIFIED"
  | "INVALID_CREDITS"
  | "NOT_ENROLLED_EDUSOFT"
  | "ADMIN_REVOKED"
  | "PENDING_CREDIT_UPDATE";

// Topic Types (matching server enums — Prisma schema)
export type TopicType = "THESIS" | "CAPSTONE";
export type TopicStatus = "ACTIVE" | "INACTIVE" | "FULL";

// Period Types (Thesis Period)
export type PeriodStatus =
  | "PLANNING"
  | "REGISTRATION"
  | "REVIEW"
  | "VERIFICATION"
  | "EXECUTION"
  | "ARCHIVED";
// Alias for backward compatibility
export type SemesterStatus = PeriodStatus;

export interface Period {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  semester?: number | null;
  status: PeriodStatus;
  planningStartDate?: string | Date | null;
  planningEndDate?: string | Date | null;
  registrationStartDate?: string | Date | null;
  registrationEndDate?: string | Date | null;
  reviewDeadline?: string | Date | null;
  verificationDate?: string | Date | null;
  // Thesis execution deadline
  submissionDeadline?: string | Date | null;
  maxApplicationsPerStudent: number;
  autoTransition: boolean;
  isCurrent: boolean;
  _count?: {
    preThesisTopics: number;
    verificationBatches: number;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}
// Alias for backward compatibility
export type Semester = Period;

export interface PeriodStats {
  topics: {
    total: number;
    active: number;
    full: number;
    inactive: number;
  };
  applications: {
    total: number;
    pending: number;
    accepted: number;
    denied: number;
    verified: number;
    invalidCredits: number;
    notEnrolled: number;
    pendingCreditUpdate: number;
    revoked: number;
  };
  enrollments: {
    total: number;
    pendingVerification: number;
    verified: number;
    invalidCredits: number;
    notEnrolled: number;
    pendingCreditUpdate: number;
    revoked: number;
  };
}

export interface PeriodFormData {
  semester: number;
  academicYear: string;
  planningStartDate?: string;
  planningEndDate?: string;
  registrationStartDate?: string;
  registrationEndDate?: string;
  reviewDeadline?: string;
  verificationDate?: string;
  submissionDeadline?: string;
  maxApplicationsPerStudent?: number;
  autoTransition?: boolean;
}
// Alias for backward compatibility
export type SemesterFormData = PeriodFormData;

// Topic Template Types
export interface TopicTemplate {
  id: string;
  title: string;
  description: string;
  topicType: TopicType;
  phase1Requirements?: string | null;
  phase2Requirements?: string | null;
  prerequisites?: string | null;
  references?: TopicReference[] | null;
  extraInstructors?: ExtraInstructor[] | null;
  defaultMaxStudents: number;
  isActive: boolean;
  instructorId: string;
  instructor?: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    department?: string | null;
  };
  _count?: {
    derivedTopics: number;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface TopicTemplateFormData {
  title: string;
  description: string;
  topicType: TopicType;
  phase1Requirements?: string;
  phase2Requirements?: string;
  prerequisites?: string;
  references?: TopicReference[];
  extraInstructors?: ExtraInstructor[];
  defaultMaxStudents: number;
}

// Instructor info from Topic response
export interface TopicInstructor {
  id: string;
  userId: string;
  fullName: string;
  email: string;
}

// Reference format from server
export interface TopicReference {
  text: string;
  url?: string;
}

// Extra instructor format (co-advisors, external advisors)
export interface ExtraInstructor {
  name: string;
  title?: string;
  email?: string;
  phone?: string;
  company?: string; // For industry advisors
  position?: string; // Job title at company
  university?: string; // For external university advisors
  department?: string; // Faculty/department
  specialization?: string; // Research area
}

// Topic model matching server response
export interface PreThesisTopic {
  id: string;
  topicCode: string;
  semester: string;
  topicType: TopicType;
  title: string;
  description: string;
  phase1Requirements?: string | null;
  phase2Requirements?: string | null;
  maxStudents: number;
  currentStudents: number;
  prerequisites?: string | null;
  references?: TopicReference[] | null;
  extraInstructors?: ExtraInstructor[] | null;
  status: TopicStatus;
  instructorId: string;
  instructor: TopicInstructor;
  // Period relation
  periodId?: string | null;
  periodRef?: {
    id: string;
    code: string;
    name: string;
    status: PeriodStatus;
    registrationStartDate?: string | Date | null;
    registrationEndDate?: string | Date | null;
  } | null;
  // Template relation (new)
  templateId?: string | null;
  template?: {
    id: string;
    title: string;
  } | null;
  _count?: {
    registrations: number;
  };
  createdAt: string | Date;
  updatedAt: string | Date;
}

// Paginated response wrapper
export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Pre-Thesis Submission Types
export interface PreThesisSubmission {
  id: string;
  preThesisId: string;
  type: SubmissionType;

  // For REPORT type
  fileName?: string | null;
  filePath?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;

  // For REPOSITORY type
  repositoryUrl?: string | null;
  repositoryName?: string | null;

  description?: string | null;
  submittedAt: string | Date;
}

// Pre-Thesis Submission form data
export interface PreThesisSubmissionFormData {
  type: SubmissionType;
  file?: File;
  repositoryUrl?: string;
  repositoryName?: string;
  description?: string;
}

// Pre-Thesis record (created when application is verified)
export interface PreThesis {
  id: string;
  periodId: string;
  period?: Period;
  studentId: string;
  student?: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    program?: string | null;
    major?: string | null;
  };
  topicId: string;
  topic?: {
    id: string;
    topicCode?: string;
    title: string;
    description?: string;
    instructor?: {
      id: string;
      userId?: string;
      fullName: string;
      email: string;
    };
    period?: Period;
  };
  applicationId: string;
  status: 'IN_PROGRESS';
  submissions?: PreThesisSubmission[];
  createdAt: string | Date;
  updatedAt: string | Date;
}

// Pre-Thesis Application Types (matching server response)
export interface PreThesisApplication {
  id: string;

  status: RegistrationStatus;
  motivationLetter?: string | null;
  instructorComment?: string | null;
  adminComment?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | Date | null;
  verifiedBy?: string | null;
  verifiedAt?: string | Date | null;
  // Credit tracking
  creditsClaimed?: number | null;
  creditsVerified?: number | null;

  studentId: string;
  student?: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    major?: string | null;
    program?: string | null;
  };

  topicId: string;
  topic?: {
    id: string;
    topicCode?: string;
    title: string;
    description?: string;
    phase1Requirements?: string | null;
    phase2Requirements?: string | null;
    instructor?: {
      id: string;
      fullName: string;
      email: string;
    };
    period?: Period;
  };

  periodId: string;
  period?: Period;

  // Pre-thesis relation (created on verification)
  preThesis?: { id: string } | null;

  createdAt: string | Date;
  updatedAt: string | Date;
}

// Alias for backward compatibility
export type ThesisApplication = PreThesisApplication;

export interface UploadedDocument {
  id: string;
  name: string;
  type: string;
  url: string;
  uploadedAt: Date;
}

// EDUSoft Data Types
export interface EDUSoftStudent {
  studentId: string;
  name: string;
  major: string;
  enrolledInThesis: boolean;
  actualCredits: number;
  englishProficiency: boolean;
  semester: string;
}

// Notification Types
export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  createdAt: Date;
}

// Statistics Types
export interface DashboardStats {
  totalTopics: number;
  totalApplications: number;
  pendingReviews: number;
  acceptedApplications: number;
  verifiedRegistrations: number;
  invalidRegistrations: number;
}

// Form Types (matching server DTOs)
export interface ApplicationFormData {
  topicId: string;
  motivationLetter?: string;
}

export interface TopicFormData {
  periodId: string; // Required: UUID of the Period entity
  semester?: string; // Optional: legacy field (auto-populated from Period.code)
  topicType: TopicType;
  title: string;
  description: string;
  phase1Requirements?: string;
  phase2Requirements?: string;
  references?: TopicReference[];
  extraInstructors?: ExtraInstructor[];
  prerequisites?: string;
  maxStudents: number;
}

// ============ THESIS EXECUTION TYPES ============

// Thesis Status
export type ThesisStatus =
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "PHASE1_GRADING"
  | "ELIGIBLE_FOR_DEFENSE"
  | "NOT_ELIGIBLE"
  | "DEFENSE_SCHEDULED"
  | "COMPLETED"
  | "FAILED"
  | "DROPPED";
export type SubmissionType = "REPORT" | "REPOSITORY";

// Thesis entity
export interface Thesis {
  id: string;
  periodId: string;
  instructorId: string;

  // Registration ID (for signature operations)
  registrationId?: string;

  // Student 1 (primary) - REQUIRED
  student1Id: string; // Database UUID
  student1UserId: string; // Actual student ID (e.g., ITCSIU22999)
  student1Name: string;
  student1PersonalEmail?: string | null;
  student1Phone?: string | null;

  // Student 2 (optional for team projects)
  student2Id?: string | null; // Database UUID
  student2UserId?: string | null; // Actual student ID
  student2Name?: string | null;
  student2PersonalEmail?: string | null;
  student2Phone?: string | null;

  // Legacy team member fields (for backwards compatibility)
  teamMemberId?: string | null;
  teamMemberName?: string | null;

  // Project details
  thesisTitle: string;
  customTitle?: string | null;
  goals: string;
  agreedRequirements?: string | null;
  notes?: string | null;

  // Status
  status: ThesisStatus;

  // Instructors
  instructorName?: string | null;
  instructorEmail?: string | null;
  extraInstructors?: ExtraInstructor[] | null;

  // Relations
  registrations?: ThesisApplication[];
  // Single registration relation (for my-thesis and instructor views)
  registration?: ThesisRegistration;
  submissions?: ThesisSubmission[];
  reviewer?: ThesisReviewer | null;

  // Period relation
  period?: Period;
  instructor?: User;

  completedAt?: string | Date | null;

  createdAt: string | Date;
  updatedAt: string | Date;
}

// Simplified registration for thesis context
export interface ThesisRegistration {
  id: string;
  status: RegistrationStatus;
  student?: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    major?: string | null;
    program?: string | null;
  };
  topic?: {
    id: string;
    topicCode: string;
    title: string;
    phase1Requirements?: string | null;
    phase2Requirements?: string | null;
    instructor?: {
      id: string;
      userId: string;
      fullName: string;
      email: string;
      department?: string | null;
    };
    periodRef?: {
      id: string;
      code: string;
      name: string;
      status: PeriodStatus;
      submissionDeadline?: string | Date | null;
    };
  };
}

// Thesis submission
export interface ThesisSubmission {
  id: string;
  type: SubmissionType;

  // For REPORT type
  fileName?: string | null;
  filePath?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;

  // For REPOSITORY type
  repositoryUrl?: string | null;
  repositoryName?: string | null;

  description?: string | null;
  submittedAt: string | Date;
}

// Submission form data
export interface SubmissionFormData {
  type: SubmissionType;
  file?: File;
  repositoryUrl?: string;
  repositoryName?: string;
  description?: string;
}

// Manual thesis creation (instructor-created)
export interface CreateManualThesisData {
  periodId: string;
  student1Id: string; // Database UUID
  student1UserId?: string; // Actual student ID (optional, auto-fetched from student record)
  student1Name: string;
  student1PersonalEmail?: string;
  student1Phone?: string;
  student2Id?: string; // Database UUID
  student2UserId?: string; // Actual student ID (optional, auto-fetched from student record)
  student2Name?: string;
  student2PersonalEmail?: string;
  student2Phone?: string;
  thesisTitle: string;
  goals?: string; // Optional
  agreedRequirements?: string;
  extraInstructors?: ExtraInstructor[];
}

// Student contact information update
export interface StudentContactData {
  personalEmail: string;
  phone: string;
}

// Thesis info update (for both students and instructors)
export interface UpdateThesisInfoData {
  thesisTitle?: string;
  goals?: string;
  agreedRequirements?: string;
  // Student 1 contact info
  student1PersonalEmail?: string;
  student1Phone?: string;
  // Student 2 contact info (if exists)
  student2PersonalEmail?: string;
  student2Phone?: string;
}

// Thesis statistics
export interface ThesisStats {
  total: number;
  inProgress: number;
  submitted: number;
  phase1Grading: number;
  eligibleForDefense: number;
  notEligible: number;
  defenseScheduled: number;
  completed: number;
  failed: number;
  dropped: number;
}

// Batch Requirement Types
export interface BatchRequirement {
  id: string;
  batchYear: number;
  major: string;
  totalRequiredCredits: number;
  thesisCourseCredits: number;
  minimumPercentage: number;
  curriculumVersion?: string;
  notes?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateBatchRequirementDto {
  totalRequiredCredits?: number;
  thesisCourseCredits?: number;
  minimumPercentage?: number;
  curriculumVersion?: string;
  notes?: string;
}

export interface CreateBatchRequirementDto {
  batchYear: number;
  major: string;
  totalRequiredCredits?: number;
  thesisCourseCredits?: number;
  minimumPercentage?: number;
  curriculumVersion?: string;
  notes?: string;
}

export interface FilterBatchRequirementsDto {
  batchYear?: number;
  major?: string;
}

// ============ REGISTRATION FORM SIGNATURE TYPES ============

// Signature status for a thesis registration form
export interface RegistrationFormSignatureStatus {
  student1Signed: boolean;
  student2Signed: boolean;
  instructorSigned: boolean;
  student1SignedAt?: string | Date | null;
  student2SignedAt?: string | Date | null;
  instructorSignedAt?: string | Date | null;
  hasSecondStudent: boolean;
  allSigned: boolean;
}

// ============ THESIS ENROLLMENT TYPES ============

// Thesis Enrollment Status (for thesis course verification)
export type ThesisEnrollmentStatus =
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "NOT_ENROLLED_EDUSOFT"
  | "INVALID_CREDITS"
  | "ADMIN_REVOKED"
  | "PENDING_CREDIT_UPDATE";

// Thesis Enrollment (created when instructor creates thesis)
export interface ThesisEnrollment {
  id: string;
  thesisId: string;
  studentId: string;
  periodId: string;

  // Relations
  student?: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    major?: string | null;
    program?: string | null;
  };
  thesis?: Thesis;
  period?: Period;

  // Verification fields
  status: ThesisEnrollmentStatus;
  creditsVerified?: number | null;
  verifiedBy?: string | null;
  verifiedAt?: string | Date | null;
  adminComment?: string | null;

  createdAt: string | Date;
  updatedAt: string | Date;
}

// Thesis Enrollment Filters
export interface ThesisEnrollmentFilters {
  periodId?: string;
  status?: ThesisEnrollmentStatus;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// Thesis Enrollment Statistics
export interface ThesisEnrollmentStats {
  total: number;
  pendingVerification: number;
  verified: number;
  notEnrolled: number;
  invalidCredits: number;
  revoked: number;
}

export interface PreThesisApplicationStats {
  total: number;
  pendingReview: number;
  accepted: number;
  denied: number;
  verified: number;
  invalidCredits: number;
  notEnrolled: number;
  revoked: number;
  pendingCreditUpdate: number;
}

// ============ DOMAIN & INSTRUCTOR TYPES ============

export interface Domain {
  id: string;
  name: string;
  isActive: boolean;
  _count?: { instructors: number };
  createdAt: string;
  updatedAt: string;
}

export interface InstructorProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  role: "instructor";
  academicTitle?: string | null;
  isActive: boolean;
  domains: { id: string; name: string }[];
  _count?: {
    thesesAsInstructor: number;
    reviewerAssignments: number;
    councilMemberships: number;
  };
  createdAt: string;
  updatedAt: string;
}

// ============ GRADING & DEFENSE TYPES ============

export type GradeType = "SUPERVISOR" | "REVIEWER" | "COUNCIL";
export type CouncilRole = "CHAIR" | "MEMBER" | "SECRETARY";

export interface ThesisReviewer {
  id: string;
  thesisId: string;
  reviewerId: string;
  assignedBy: string;
  assignedAt: string;
  reviewer: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    academicTitle?: string | null;
  };
}

export interface ReviewerSuggestion {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  academicTitle?: string | null;
  domains: { id: string; name: string }[];
  domainMatchCount: number;
  currentWorkload: number;
  _count: { reviewerAssignments: number };
}

export interface BulkAssignReviewerResponse {
  succeeded: string[];
  failed: { id: string; reason: string }[];
}

export interface ThesisGrade {
  id: string;
  thesisId: string;
  graderId: string;
  gradeType: GradeType;
  score: number;
  comment?: string | null;
  gradedAt: string;
  grader: {
    id: string;
    userId: string;
    fullName: string;
    academicTitle?: string | null;
  };
}

export interface ThesisGradeSummary {
  thesis: {
    id: string;
    thesisTitle: string;
    status: ThesisStatus;
    finalGrade: number | null;
  };
  grades: ThesisGrade[];
  summary: {
    supervisorScore: number | null;
    reviewerScore: number | null;
    councilGrades: { graderId: string; graderName: string; score: number }[];
    phase1Average: number | null;
    finalGrade: number | null;
    totalGrades: number;
  };
}

export interface CouncilMember {
  id: string;
  councilId: string;
  userId: string;
  role: CouncilRole;
  position: number;
  user: {
    id: string;
    userId?: string;
    fullName: string;
    email?: string;
    academicTitle?: string | null;
  };
}

export interface DefenseCouncil {
  id: string;
  periodId: string;
  name: string;
  members: CouncilMember[];
  theses?: DefenseCouncilThesis[];
  _count?: { theses: number };
  createdAt: string;
  updatedAt: string;
}

export interface DefenseCouncilThesis {
  id: string;
  councilId: string;
  thesisId: string;
  thesis: {
    id: string;
    thesisTitle: string;
    status: ThesisStatus;
    finalGrade: number | null;
    student1UserId: string;
    student1Name: string;
    student2UserId?: string | null;
    student2Name?: string | null;
    instructor: { fullName: string; academicTitle?: string | null };
    reviewer?: {
      reviewer: { fullName: string; academicTitle?: string | null };
    };
  };
}

export interface PeriodGradeSummaryItem {
  thesisId: string;
  student1UserId: string;
  student1Name: string;
  student2UserId?: string | null;
  student2Name?: string | null;
  thesisTitle: string;
  supervisor: { fullName: string; academicTitle?: string | null };
  reviewer?: { fullName: string; academicTitle?: string | null } | null;
  council?: { id: string; name: string } | null;
  status: ThesisStatus;
  supervisorScore: number | null;
  reviewerScore: number | null;
  councilGrades: { graderName: string; score: number }[];
  finalGrade: number | null;
}

export interface PendingGradeThesis {
  id: string;
  thesisTitle: string;
  status: ThesisStatus;
  student1UserId: string;
  student1Name: string;
  student2UserId?: string | null;
  student2Name?: string | null;
  periodId: string;
  existingGrade: {
    id: string;
    score: number;
    comment?: string | null;
    gradedAt: string;
  } | null;
  supervisorName?: string;
  councilId?: string;
  councilName?: string;
  councilRole?: CouncilRole;
  councilPosition?: number;
}

export interface MyPendingGrades {
  asSupervisor: PendingGradeThesis[];
  asReviewer: PendingGradeThesis[];
  asCouncilMember: PendingGradeThesis[];
}

export interface CouncilMemberSuggestion {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  academicTitle: string | null;
  domains: { id: string; name: string }[];
  domainCoverageCount: number;
  currentCouncilCount: number;
  score: number;
}

// ============ Council Generation ============

export interface GenerationOverview {
  eligibleThesesCount: number;
  unresolvedCount: number;
  existingCouncilsCount: number;
  availableInstructorsCount: number;
  domainDistribution: {
    domainId: string;
    domainName: string;
    count: number;
  }[];
  canGenerate: boolean;
  blockingReasons: string[];
}

export interface DraftCouncilMember {
  userId: string;
  fullName: string;
  email: string;
  academicTitle: string | null;
  domains: { id: string; name: string }[];
  role: CouncilRole;
  position: number;
  isSupervisor: boolean;
  score: number;
}

export interface DraftCouncilThesis {
  id: string;
  thesisTitle: string;
  student1Name: string;
  student2Name?: string | null;
  supervisorName: string;
  supervisorId: string;
}

export interface DraftCouncil {
  name: string;
  members: DraftCouncilMember[];
  theses: DraftCouncilThesis[];
  stats: {
    thesisCount: number;
    supervisorsIncluded: number;
  };
}
