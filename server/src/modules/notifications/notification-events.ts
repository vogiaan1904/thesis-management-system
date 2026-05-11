// ============ Event Name Constants ============

export const NOTIFICATION_EVENTS = {
  // Pre-thesis
  APPLICATION_SUBMITTED: 'notification.application.submitted',
  APPLICATION_REVIEWED: 'notification.application.reviewed',
  APPLICATION_REVOKED: 'notification.application.revoked',

  // Verification
  VERIFICATION_COMPLETE: 'notification.verification.complete',

  // Thesis
  THESIS_CREATED: 'notification.thesis.created',
  THESIS_COMPLETED: 'notification.thesis.completed',

  // Submissions
  DELIVERABLE_SUBMITTED: 'notification.deliverable.submitted',

  // Signatures
  SIGNATURE_UPLOADED: 'notification.signature.uploaded',
  ALL_SIGNATURES_COMPLETE: 'notification.signatures.complete',
  SIGNATURE_DELETED: 'notification.signature.deleted',

  // Period
  PERIOD_TRANSITIONED: 'notification.period.transitioned',
  AUTO_TRANSITION_BLOCKED: 'notification.period.auto-transition-blocked',

  // Admin
  BATCH_PROCESSING_COMPLETE: 'notification.batch.complete',
  DISCREPANCY_DETECTED: 'notification.discrepancy.detected',

  // Enrollment
  ENROLLMENT_REVOKED: 'notification.enrollment.revoked',
  MANUAL_CREDIT_UPDATE: 'notification.credit.updated',

  // Additional
  APPLICATION_WITHDRAWN: 'notification.application.withdrawn',
  THESIS_INFO_UPDATED: 'notification.thesis.info-updated',

  // Grading & Defense
  THESIS_DROPPED: 'notification.thesis.dropped',
  REVIEWER_ASSIGNED: 'notification.reviewer.assigned',
  PHASE1_GRADE_SUBMITTED: 'notification.grade.phase1-submitted',
  DEFENSE_ELIGIBILITY: 'notification.defense.eligibility',
  THESIS_ASSIGNED_TO_COUNCIL: 'notification.defense.council-assigned',
  PHASE2_GRADE_SUBMITTED: 'notification.grade.phase2-submitted',
  FINAL_GRADE_CALCULATED: 'notification.grade.final-calculated',

  // Domain
  DOMAIN_REQUESTED: 'notification.domain.requested',
  DOMAIN_AUTO_CLASSIFIED: 'notification.domain.auto-classified',

  // Pre-thesis topics (admin)
  TOPIC_DEACTIVATED: 'notification.topic.deactivated',
  TOPIC_DELETED: 'notification.topic.deleted',
} as const;

// ============ Event Payload Interfaces ============

export interface ApplicationSubmittedEvent {
  applicationId: string;
  studentId: string; // UUID
  studentName: string;
  studentUserId: string; // Display ID like ITCSIU22241
  instructorId: string; // UUID
  topicCode: string;
  topicTitle: string;
}

export interface ApplicationReviewedEvent {
  applicationId: string;
  studentId: string;
  instructorId: string;
  decision: 'ACCEPT' | 'REJECT';
  topicCode: string;
  topicTitle: string;
  comment?: string;
}

export interface ApplicationRevokedEvent {
  applicationId: string;
  studentId: string;
  instructorId: string;
  topicCode: string;
  topicTitle: string;
  adminComment?: string;
}

export interface VerificationCompleteEvent {
  applicationId?: string;
  enrollmentId?: string;
  studentId: string;
  instructorId?: string;
  status: string; // VERIFIED, INVALID_CREDITS, NOT_ENROLLED_EDUSOFT, PENDING_CREDIT_UPDATE
  topicCode?: string;
  thesisTitle?: string;
  courseType: string;
}

export interface ThesisCreatedEvent {
  thesisId: string;
  instructorId: string;
  instructorName: string;
  studentId: string;
  thesisTitle: string;
}

export interface ThesisCompletedEvent {
  thesisId: string;
  thesisTitle: string;
  instructorId: string;
  studentId: string;
}

export interface DeliverableSubmittedEvent {
  entityType: 'pre-thesis-application' | 'pre-thesis' | 'thesis';
  entityId: string;
  studentId: string;
  studentName: string;
  instructorId: string;
  submissionType: string;
  title: string;
}

export interface SignatureUploadedEvent {
  thesisId: string;
  thesisTitle: string;
  signerId: string;
  signerRole: 'student' | 'instructor';
  signerName: string;
  studentId: string;
  instructorId: string;
  allSigned: boolean;
}

export interface AllSignaturesCompleteEvent {
  thesisId: string;
  thesisTitle: string;
  studentId: string;
  instructorId: string;
}

export interface SignatureDeletedEvent {
  thesisId: string;
  thesisTitle: string;
  deletedByName: string;
  deletedRole: 'student' | 'instructor';
  studentId: string;
  instructorId: string;
}

export interface PeriodTransitionedEvent {
  periodId: string;
  periodCode: string;
  periodName: string;
  newStatus: string;
}

export interface AutoTransitionBlockedEvent {
  periodId: string;
  periodCode: string;
  periodName: string;
  currentStatus: string;
  targetStatus: string;
  reason: string;
}

export interface BatchProcessingCompleteEvent {
  batchId: string;
  courseType: string;
  totalStudents: number;
  status: string;
}

export interface DiscrepancyDetectedEvent {
  periodId: string;
  courseType: string;
  count: number;
  batchId: string;
}

export interface EnrollmentRevokedEvent {
  enrollmentId: string;
  studentId: string;
  instructorId: string;
  thesisTitle: string;
  comment?: string;
}

export interface ManualCreditUpdateEvent {
  enrollmentId?: string;
  applicationId?: string;
  studentId: string;
  credits: number;
  resultStatus: string;
  courseType: string;
}

export interface ApplicationWithdrawnEvent {
  applicationId: string;
  studentId: string;
  studentName: string;
  instructorId: string;
  topicCode: string;
  previousStatus: string;
}

export interface ThesisInfoUpdatedEvent {
  thesisId: string;
  thesisTitle: string;
  updatedById: string;
  updatedByName: string;
  updatedFields: string[];
  studentId: string;
  instructorId: string;
}

// ============ Grading & Defense Events ============

export interface ThesisDroppedEvent {
  thesisId: string;
  thesisTitle: string;
  instructorId: string;
  studentId: string;
}

export interface ReviewerAssignedEvent {
  thesisId: string;
  thesisTitle: string;
  reviewerId: string;
  reviewerName: string;
  studentId: string;
  instructorId: string;
}

export interface Phase1GradeSubmittedEvent {
  thesisId: string;
  thesisTitle: string;
  graderId: string;
  gradeType: 'SUPERVISOR' | 'REVIEWER';
  score: number;
}

export interface DefenseEligibilityEvent {
  thesisId: string;
  thesisTitle: string;
  studentId: string;
  instructorId: string;
  eligible: boolean;
  phase1Average: number;
}

export interface ThesisAssignedToCouncilEvent {
  thesisId: string;
  thesisTitle: string;
  councilId: string;
  councilName: string;
  studentId: string;
  instructorId: string;
  memberIds: string[];
}

export interface Phase2GradeSubmittedEvent {
  thesisId: string;
  thesisTitle: string;
  graderId: string;
  score: number;
}

export interface FinalGradeCalculatedEvent {
  thesisId: string;
  thesisTitle: string;
  studentId: string;
  instructorId: string;
  finalGrade: number;
  passed: boolean;
}

// ============ Domain Events ============

export interface DomainAutoClassifiedEvent {
  domainId: string;
  domainName: string;
  groupNames: string[];
  groupCount: number;
}

// ============ Pre-Thesis Topic Events ============

export interface TopicDeactivatedEvent {
  topicId: string;
  topicCode: string;
  topicTitle: string;
  instructorId: string;
}

export interface TopicDeletedEvent {
  topicCode: string;
  topicTitle: string;
  instructorId: string;
}
