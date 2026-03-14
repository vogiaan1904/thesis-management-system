export type NotificationType =
  | 'NEW_APPLICATION'
  | 'APPLICATION_ACCEPTED'
  | 'APPLICATION_DENIED'
  | 'APPLICATION_REVOKED'
  | 'VERIFICATION_VERIFIED'
  | 'VERIFICATION_INVALID_CREDITS'
  | 'VERIFICATION_NOT_ENROLLED'
  | 'VERIFICATION_PENDING_CREDIT'
  | 'THESIS_CREATED'
  | 'THESIS_COMPLETED'
  | 'DELIVERABLE_SUBMITTED'
  | 'SIGNATURE_UPLOADED'
  | 'ALL_SIGNATURES_COMPLETE'
  | 'SIGNATURE_DELETED'
  | 'PERIOD_REGISTRATION_OPEN'
  | 'PERIOD_REVIEW_STARTED'
  | 'PERIOD_VERIFICATION_STARTED'
  | 'PERIOD_EXECUTION_STARTED'
  | 'BATCH_PROCESSING_COMPLETE'
  | 'DISCREPANCY_DETECTED'
  | 'ENROLLMENT_REVOKED'
  | 'MANUAL_CREDIT_UPDATE'
  | 'AUTO_TRANSITION_BLOCKED';

export type NotificationPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface AppNotification {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: string;
  entityId?: string;
  entityType?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}
