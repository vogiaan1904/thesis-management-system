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
  // Aggregated stats — populated by GET /periods/current
  stats?: CurrentPeriodStats;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CurrentPeriodStats {
  topics: { total: number; active: number; full: number };
  applications: { total: number; pending: number; verified: number };
  thesisEnrollments: { total: number; verified: number; pending: number };
  theses: { total: number; inProgress: number; completed: number };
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
  domains?: { id: string; name: string }[];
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
  domainIds?: string[];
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
  domains?: { id: string; name: string }[];
  _count?: {
    registrations?: number;
    applications?: number;
    preTheses?: number;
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
  application?: {
    id: string;
    status: string;
  };
  status: 'IN_PROGRESS';
  submissions?: PreThesisSubmission[];
  _count?: {
    submissions: number;
  };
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
  domainIds?: string[];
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

  // Student (required)
  studentId: string; // Database UUID
  studentUserId: string; // Actual student ID (e.g., ITCSIU22999)
  studentName: string;
  studentPersonalEmail?: string | null;
  studentPhone?: string | null;

  // Project details
  thesisTitle: string;
  customTitle?: string | null;
  goals: string;
  agreedRequirements?: string | null;
  notes?: string | null;

  // Status
  status: ThesisStatus;

  // Enrollment verification (admin-owned, previously on ThesisEnrollment)
  enrollmentStatus: ThesisEnrollmentStatus;
  enrollmentAdminComment?: string | null;
  enrollmentVerifiedBy?: string | null;
  enrollmentVerifiedAt?: string | Date | null;
  creditsVerified?: number | null;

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
  domains?: { id: string; name: string }[];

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
  studentId: string; // Database UUID
  studentName: string;
  thesisTitle: string;
  goals?: string; // Optional
  agreedRequirements?: string;
  extraInstructors?: ExtraInstructor[];
  domainIds?: string[];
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
  notes?: string;
  domainIds?: string[];
  // Student contact info
  studentPersonalEmail?: string;
  studentPhone?: string;
  extraInstructors?: { name: string; email?: string; role?: string }[];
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
  studentSigned: boolean;
  instructorSigned: boolean;
  studentSignedAt?: string | Date | null;
  instructorSignedAt?: string | Date | null;
  allSigned: boolean;
}

// ============ THESIS ENROLLMENT VERIFICATION TYPES ============

// Thesis Enrollment Verification Status (fields live on Thesis model)
export type ThesisEnrollmentStatus =
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "NOT_ENROLLED_EDUSOFT"
  | "INVALID_CREDITS"
  | "ADMIN_REVOKED"
  | "PENDING_CREDIT_UPDATE";

// Thesis Enrollment Statistics (aggregated over Thesis.enrollmentStatus)
export interface ThesisEnrollmentStats {
  total: number;
  pendingVerification: number;
  verified: number;
  notEnrolled: number;
  invalidCredits: number;
  revoked: number;
  pendingCreditUpdate: number;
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
  needsGroupClassification: boolean;
  _count?: { instructors: number };
  createdAt: string;
  updatedAt: string;
}

export interface DomainGroup {
  id: string;
  name: string;
  description?: string;
  _count?: { members: number };
  members?: { domain: Domain }[];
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
export type CommitteeRole = "CHAIR" | "MEMBER" | "SECRETARY";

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
  domainGroupMatchCount: number;
  domainScore: number;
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
  criteria?: CommitteeCriteriaScore[];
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

export interface CommitteeMember {
  id: string;
  councilId: string;
  userId: string;
  role: CommitteeRole;
  user: {
    id: string;
    userId?: string;
    fullName: string;
    email?: string;
    academicTitle?: string | null;
  };
}

export interface DefenseCommittee {
  id: string;
  periodId: string;
  name: string;
  members: CommitteeMember[];
  theses?: DefenseCommitteeThesis[];
  _count?: { theses: number };
  createdAt: string;
  updatedAt: string;
}

export interface DefenseCommitteeThesis {
  id: string;
  councilId: string;
  thesisId: string;
  thesis: {
    id: string;
    thesisTitle: string;
    status: ThesisStatus;
    finalGrade: number | null;
    studentUserId: string;
    studentName: string;
    instructor: { fullName: string; academicTitle?: string | null };
    reviewer?: {
      reviewer: { fullName: string; academicTitle?: string | null };
    };
  };
}

export interface PeriodGradeSummaryItem {
  thesisId: string;
  studentUserId: string;
  studentName: string;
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

export interface CommitteeCriterion {
  index: number;
  maxScore: number;
  description: string;
}

export interface CommitteeCriteriaScore {
  criterionIndex: number;
  maxScore: number;
  score: number;
}

export interface PendingGradeThesis {
  id: string;
  thesisTitle: string;
  status: ThesisStatus;
  studentUserId: string;
  studentName: string;
  periodId: string;
  existingGrade: {
    id: string;
    score: number;
    comment?: string | null;
    gradedAt: string;
    criteria?: CommitteeCriteriaScore[];
  } | null;
  /** Whether the grade can still be submitted or updated. False when thesis has moved past the grading phase. */
  isEditable: boolean;
  supervisorName?: string;
  councilId?: string;
  councilName?: string;
  councilRole?: CommitteeRole;
}

export interface MyPendingGrades {
  asSupervisor: PendingGradeThesis[];
  asReviewer: PendingGradeThesis[];
  asCouncilMember: PendingGradeThesis[];
}

export interface CommitteeMemberSuggestion {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  academicTitle: string | null;
  domains: { id: string; name: string }[];
  domainCoverageCount: number;
  domainGroupCoverageCount: number;
  domainScore: number;
  currentCouncilCount: number;
  score: number;
}

// ============ Committee Generation ============

export interface GenerationOverview {
  eligibleThesesCount: number;
  phase1GradingCount: number;
  unresolvedCount: number;
  existingCouncilsCount: number;
  availableInstructorsCount: number;
  domainDistribution: {
    domainId: string;
    domainName: string;
    count: number;
  }[];
  canGenerate: boolean;
  canApply: boolean;
  blockingReasons: string[];
}

export interface GenerateDraftResponse {
  councils: DraftCommittee[];
  canApply: boolean;
  warnings?: string[];
}

export interface SuggestionDraft<T = unknown> {
  id: string;
  periodId: string;
  type: 'REVIEWER_PLAN' | 'COMMITTEE_SUGGESTION';
  status: 'SAVED' | 'APPLIED';
  data: T;
  config: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  warnings: string[];
}

export type ReviewerPlanDraft = SuggestionDraft<ReviewerPlan> & { warnings: string[] };
export type CommitteeDraft = SuggestionDraft<DraftCommittee[]> & { warnings: string[]; canApply: boolean };

export interface DraftCommitteeMember {
  userId: string;
  fullName: string;
  email: string;
  academicTitle: string | null;
  domains: { id: string; name: string }[];
  role: CommitteeRole;
  isSupervisor: boolean;
  isReviewer: boolean;
  score: number;
}

export interface DraftCommitteeThesis {
  id: string;
  thesisTitle: string;
  studentName: string;
  supervisorName: string;
  supervisorId: string;
  reviewerName: string | null;
  reviewerId: string | null;
}

export interface DraftCommittee {
  name: string;
  members: DraftCommitteeMember[];
  theses: DraftCommitteeThesis[];
  stats: {
    thesisCount: number;
    supervisorsIncluded: number;
    reviewersIncluded?: number;
  };
}

// ============ Reviewer Plan Types ============

export interface ReviewerPlanThesis {
  id: string;
  thesisTitle: string | null;
  studentName: string;
  studentUserId: string;
  supervisor: { id: string; fullName: string };
  domainMatchCount: number;
  domainGroupMatchCount: number;
  domainScore: number;
  domains: { id: string; name: string }[];
}

export interface ReviewerPlanGroup {
  reviewer: {
    id: string;
    fullName: string;
    academicTitle: string | null;
    domains: { id: string; name: string }[];
  };
  currentWorkload: number;
  newAssignments: number;
  theses: ReviewerPlanThesis[];
}

export interface ReviewerPlan {
  summary: {
    totalTheses: number;
    totalReviewers: number;
    totalInstructors: number;
    averageLoad: number;
    maxReviewLoad: number;
    warnings: string[];
  };
  reviewerGroups: ReviewerPlanGroup[];
  unassigned: {
    thesisId: string;
    thesisTitle: string | null;
    supervisorId: string;
    reason: string;
  }[];
}
