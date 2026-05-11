import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from './notifications.service';
import {
  NOTIFICATION_EVENTS,
  ApplicationSubmittedEvent,
  ApplicationReviewedEvent,
  ApplicationRevokedEvent,
  VerificationCompleteEvent,
  ThesisCreatedEvent,
  ThesisCompletedEvent,
  DeliverableSubmittedEvent,
  SignatureUploadedEvent,
  AllSignaturesCompleteEvent,
  SignatureDeletedEvent,
  PeriodTransitionedEvent,
  AutoTransitionBlockedEvent,
  BatchProcessingCompleteEvent,
  DiscrepancyDetectedEvent,
  EnrollmentRevokedEvent,
  ManualCreditUpdateEvent,
  ApplicationWithdrawnEvent,
  ThesisInfoUpdatedEvent,
  DomainAutoClassifiedEvent,
  TopicDeactivatedEvent,
  TopicDeletedEvent,
} from './notification-events';

@Injectable()
export class NotificationListener {
  private readonly logger = new Logger(NotificationListener.name);

  constructor(private readonly notificationsService: NotificationsService) {}

  // ============ Pre-thesis Application Events ============

  @OnEvent(NOTIFICATION_EVENTS.APPLICATION_SUBMITTED)
  async handleApplicationSubmitted(event: ApplicationSubmittedEvent) {
    await this.notificationsService.createAndSend({
      userId: event.instructorId,
      type: 'NEW_APPLICATION',
      priority: 'HIGH',
      title: 'New Pre-Thesis Application',
      message: `${event.studentName} (${event.studentUserId}) applied to ${event.topicCode}`,
      entityId: event.applicationId,
      entityType: 'pre-thesis-application',
      metadata: {
        topicCode: event.topicCode,
        studentName: event.studentName,
      },
      sendEmail: true,
    });
  }

  @OnEvent(NOTIFICATION_EVENTS.APPLICATION_REVIEWED)
  async handleApplicationReviewed(event: ApplicationReviewedEvent) {
    const isAccepted = event.decision === 'ACCEPT';
    await this.notificationsService.createAndSend({
      userId: event.studentId,
      type: isAccepted ? 'APPLICATION_ACCEPTED' : 'APPLICATION_DENIED',
      priority: 'HIGH',
      title: isAccepted ? 'Application Accepted' : 'Application Denied',
      message: isAccepted
        ? `Your application for ${event.topicCode} has been accepted!`
        : `Your application for ${event.topicCode} has been denied.${event.comment ? ` Reason: ${event.comment}` : ''}`,
      entityId: event.applicationId,
      entityType: 'pre-thesis-application',
      metadata: { topicCode: event.topicCode, decision: event.decision },
      sendEmail: true,
    });
  }

  @OnEvent(NOTIFICATION_EVENTS.APPLICATION_REVOKED)
  async handleApplicationRevoked(event: ApplicationRevokedEvent) {
    // Notify student
    await this.notificationsService.createAndSend({
      userId: event.studentId,
      type: 'APPLICATION_REVOKED',
      priority: 'HIGH',
      title: 'Application Revoked',
      message: `Your application for ${event.topicCode} has been revoked by admin.${event.adminComment ? ` Reason: ${event.adminComment}` : ''}`,
      entityId: event.applicationId,
      entityType: 'pre-thesis-application',
      metadata: { topicCode: event.topicCode },
      sendEmail: true,
    });

    // Notify instructor
    await this.notificationsService.createAndSend({
      userId: event.instructorId,
      type: 'APPLICATION_REVOKED',
      priority: 'MEDIUM',
      title: 'Application Revoked by Admin',
      message: `The application for ${event.topicCode} has been revoked by admin.`,
      entityId: event.applicationId,
      entityType: 'pre-thesis-application',
      metadata: { topicCode: event.topicCode },
    });
  }

  // ============ Verification Events ============

  @OnEvent(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE)
  async handleVerificationComplete(event: VerificationCompleteEvent) {
    const statusMessages: Record<string, { title: string; message: string }> = {
      VERIFIED: {
        title: 'Enrollment Verified',
        message: `Your enrollment has been verified successfully.`,
      },
      INVALID_CREDITS: {
        title: 'Insufficient Credits',
        message: `Your enrollment verification failed due to insufficient credits.`,
      },
      NOT_ENROLLED_EDUSOFT: {
        title: 'Not Enrolled in EDUSoft',
        message: `You were not found in the EDUSoft enrollment data. Please contact the department.`,
      },
      PENDING_CREDIT_UPDATE: {
        title: 'Credits Pending Review',
        message: `Your credit information is missing and is being reviewed by admin.`,
      },
    };

    const info = statusMessages[event.status];
    if (!info) return;

    const isHighPriority = [
      'VERIFIED',
      'INVALID_CREDITS',
      'NOT_ENROLLED_EDUSOFT',
    ].includes(event.status);
    const entityType = event.applicationId
      ? 'pre-thesis-application'
      : 'thesis';
    const entityId = event.applicationId || event.enrollmentId;

    await this.notificationsService.createAndSend({
      userId: event.studentId,
      type:
        event.status === 'VERIFIED'
          ? 'VERIFICATION_VERIFIED'
          : event.status === 'INVALID_CREDITS'
            ? 'VERIFICATION_INVALID_CREDITS'
            : event.status === 'NOT_ENROLLED_EDUSOFT'
              ? 'VERIFICATION_NOT_ENROLLED'
              : 'VERIFICATION_PENDING_CREDIT',
      priority: isHighPriority ? 'HIGH' : 'MEDIUM',
      title: info.title,
      message: info.message,
      entityId,
      entityType,
      metadata: {
        status: event.status,
        topicCode: event.topicCode,
        thesisTitle: event.thesisTitle,
      },
      sendEmail: isHighPriority,
    });
  }

  // ============ Thesis Events ============

  @OnEvent(NOTIFICATION_EVENTS.THESIS_CREATED)
  async handleThesisCreated(event: ThesisCreatedEvent) {
    await this.notificationsService.createAndSend({
      userId: event.studentId,
      type: 'THESIS_CREATED',
      priority: 'HIGH',
      title: 'Thesis Project Assigned',
      message: `${event.instructorName} has created a thesis project: "${event.thesisTitle}"`,
      entityId: event.thesisId,
      entityType: 'thesis',
      metadata: {
        thesisTitle: event.thesisTitle,
        instructorName: event.instructorName,
      },
      sendEmail: true,
    });
  }

  @OnEvent(NOTIFICATION_EVENTS.THESIS_COMPLETED)
  async handleThesisCompleted(event: ThesisCompletedEvent) {
    const recipients = [event.studentId, event.instructorId];

    for (const userId of recipients) {
      await this.notificationsService.createAndSend({
        userId,
        type: 'THESIS_COMPLETED',
        priority: 'HIGH',
        title: 'Thesis Completed',
        message: `The thesis "${event.thesisTitle}" has been marked as completed.`,
        entityId: event.thesisId,
        entityType: 'thesis',
        metadata: { thesisTitle: event.thesisTitle },
        sendEmail: true,
      });
    }
  }

  // ============ Deliverable Events ============

  @OnEvent(NOTIFICATION_EVENTS.DELIVERABLE_SUBMITTED)
  async handleDeliverableSubmitted(event: DeliverableSubmittedEvent) {
    await this.notificationsService.createAndSend({
      userId: event.instructorId,
      type: 'DELIVERABLE_SUBMITTED',
      priority: 'MEDIUM',
      title: 'Deliverable Submitted',
      message: `${event.studentName} submitted a ${event.submissionType.toLowerCase()} for "${event.title}".`,
      entityId: event.entityId,
      entityType: event.entityType,
      metadata: {
        submissionType: event.submissionType,
        studentName: event.studentName,
      },
    });
  }

  // ============ Signature Events ============

  @OnEvent(NOTIFICATION_EVENTS.SIGNATURE_UPLOADED)
  async handleSignatureUploaded(event: SignatureUploadedEvent) {
    // Determine recipients (everyone except the signer)
    const allParties = [event.studentId, event.instructorId];
    const recipients = allParties.filter((id) => id !== event.signerId);

    const roleLabel =
      event.signerRole === 'instructor' ? 'Instructor' : `Student`;

    for (const userId of recipients) {
      await this.notificationsService.createAndSend({
        userId,
        type: 'SIGNATURE_UPLOADED',
        priority: 'MEDIUM',
        title: 'Registration Form Signed',
        message: `${event.signerName} (${roleLabel}) has signed the registration form for "${event.thesisTitle}".`,
        entityId: event.thesisId,
        entityType: 'thesis',
        metadata: {
          signerRole: event.signerRole,
          signerName: event.signerName,
        },
      });
    }
  }

  @OnEvent(NOTIFICATION_EVENTS.ALL_SIGNATURES_COMPLETE)
  async handleAllSignaturesComplete(event: AllSignaturesCompleteEvent) {
    const recipients = [event.studentId, event.instructorId];

    for (const userId of recipients) {
      await this.notificationsService.createAndSend({
        userId,
        type: 'ALL_SIGNATURES_COMPLETE',
        priority: 'MEDIUM',
        title: 'All Signatures Complete',
        message: `All required signatures for "${event.thesisTitle}" have been collected.`,
        entityId: event.thesisId,
        entityType: 'thesis',
        metadata: { thesisTitle: event.thesisTitle },
      });
    }
  }

  @OnEvent(NOTIFICATION_EVENTS.SIGNATURE_DELETED)
  async handleSignatureDeleted(event: SignatureDeletedEvent) {
    const allParties = [event.studentId, event.instructorId];

    const roleLabel =
      event.deletedRole === 'instructor' ? 'Instructor' : 'Student';

    // Notify others that a signature was removed
    for (const userId of allParties) {
      await this.notificationsService.createAndSend({
        userId,
        type: 'SIGNATURE_DELETED',
        priority: 'LOW',
        title: 'Signature Removed',
        message: `${event.deletedByName} (${roleLabel}) removed their signature from "${event.thesisTitle}" for re-signing.`,
        entityId: event.thesisId,
        entityType: 'thesis',
        metadata: { deletedRole: event.deletedRole },
      });
    }
  }

  // ============ Period Events ============

  @OnEvent(NOTIFICATION_EVENTS.PERIOD_TRANSITIONED)
  async handlePeriodTransitioned(event: PeriodTransitionedEvent) {
    await this.notificationsService.notifyPeriodTransition(event);
  }

  @OnEvent(NOTIFICATION_EVENTS.AUTO_TRANSITION_BLOCKED)
  async handleAutoTransitionBlocked(event: AutoTransitionBlockedEvent) {
    const statusLabel =
      event.targetStatus.charAt(0) + event.targetStatus.slice(1).toLowerCase();

    await this.notificationsService.notifyAdmins({
      type: 'AUTO_TRANSITION_BLOCKED',
      priority: 'HIGH',
      title: `Auto-Transition Blocked: ${event.periodCode}`,
      message:
        `Period "${event.periodName}" (${event.periodCode}) could not auto-transition ` +
        `to ${statusLabel}: ${event.reason}`,
      entityId: event.periodId,
      entityType: 'period',
      metadata: {
        currentStatus: event.currentStatus,
        targetStatus: event.targetStatus,
        reason: event.reason,
      },
    });
  }

  // ============ Admin Events ============

  @OnEvent(NOTIFICATION_EVENTS.BATCH_PROCESSING_COMPLETE)
  async handleBatchProcessingComplete(event: BatchProcessingCompleteEvent) {
    await this.notificationsService.notifyAdmins({
      type: 'BATCH_PROCESSING_COMPLETE',
      priority: 'MEDIUM',
      title: 'Batch Processing Complete',
      message: `EDUSoft ${event.courseType} batch processed: ${event.totalStudents} students (${event.status}).`,
      entityId: event.batchId,
      entityType: 'enrollment-batch',
      metadata: {
        courseType: event.courseType,
        totalStudents: event.totalStudents,
        status: event.status,
      },
    });
  }

  @OnEvent(NOTIFICATION_EVENTS.DISCREPANCY_DETECTED)
  async handleDiscrepancyDetected(event: DiscrepancyDetectedEvent) {
    await this.notificationsService.notifyAdmins({
      type: 'DISCREPANCY_DETECTED',
      priority: 'LOW',
      title: 'Verification Discrepancies Detected',
      message: `${event.count} discrepancies found during ${event.courseType} verification.`,
      entityId: event.periodId,
      entityType: 'period',
      metadata: {
        courseType: event.courseType,
        count: event.count,
      },
    });
  }

  // ============ Enrollment Events ============

  @OnEvent(NOTIFICATION_EVENTS.ENROLLMENT_REVOKED)
  async handleEnrollmentRevoked(event: EnrollmentRevokedEvent) {
    // Notify student
    await this.notificationsService.createAndSend({
      userId: event.studentId,
      type: 'ENROLLMENT_REVOKED',
      priority: 'HIGH',
      title: 'Thesis Enrollment Revoked',
      message: `Your enrollment for "${event.thesisTitle}" has been revoked by admin.${event.comment ? ` Reason: ${event.comment}` : ''}`,
      entityId: event.enrollmentId,
      entityType: 'thesis',
      metadata: { thesisTitle: event.thesisTitle },
      sendEmail: true,
    });

    // Notify instructor
    await this.notificationsService.createAndSend({
      userId: event.instructorId,
      type: 'ENROLLMENT_REVOKED',
      priority: 'MEDIUM',
      title: 'Student Enrollment Revoked',
      message: `A student enrollment for "${event.thesisTitle}" has been revoked by admin.`,
      entityId: event.enrollmentId,
      entityType: 'thesis',
      metadata: { thesisTitle: event.thesisTitle },
    });
  }

  @OnEvent(NOTIFICATION_EVENTS.MANUAL_CREDIT_UPDATE)
  async handleManualCreditUpdate(event: ManualCreditUpdateEvent) {
    const entityType = event.applicationId
      ? 'pre-thesis-application'
      : 'thesis';
    const entityId = event.applicationId || event.enrollmentId;

    await this.notificationsService.createAndSend({
      userId: event.studentId,
      type: 'MANUAL_CREDIT_UPDATE',
      priority: 'MEDIUM',
      title: 'Credit Information Updated',
      message: `Your credit information has been updated (${event.credits} credits). Status: ${event.resultStatus}.`,
      entityId,
      entityType,
      metadata: {
        credits: event.credits,
        resultStatus: event.resultStatus,
      },
    });
  }

  // ============ Application Withdrawal Events ============

  @OnEvent(NOTIFICATION_EVENTS.APPLICATION_WITHDRAWN)
  async handleApplicationWithdrawn(event: ApplicationWithdrawnEvent) {
    // Only notify instructor if application was pending review
    if (event.previousStatus === 'PENDING_INSTRUCTOR_REVIEW') {
      await this.notificationsService.createAndSend({
        userId: event.instructorId,
        type: 'APPLICATION_WITHDRAWN',
        priority: 'LOW',
        title: 'Application Withdrawn',
        message: `${event.studentName} withdrew their application for ${event.topicCode}.`,
        entityId: event.applicationId,
        entityType: 'pre-thesis-application',
        metadata: {
          topicCode: event.topicCode,
          studentName: event.studentName,
        },
      });
    }
  }

  // ============ Thesis Info Updated Events ============

  @OnEvent(NOTIFICATION_EVENTS.THESIS_INFO_UPDATED)
  async handleThesisInfoUpdated(event: ThesisInfoUpdatedEvent) {
    const fieldsText = event.updatedFields.join(', ');
    const allParties = [event.studentId, event.instructorId];
    const recipients = allParties.filter((id) => id !== event.updatedById);

    for (const userId of recipients) {
      await this.notificationsService.createAndSend({
        userId,
        type: 'THESIS_INFO_UPDATED',
        priority: 'LOW',
        title: 'Thesis Information Updated',
        message: `${event.updatedByName} updated thesis info for "${event.thesisTitle}": ${fieldsText}.`,
        entityId: event.thesisId,
        entityType: 'thesis',
        metadata: {
          updatedFields: event.updatedFields,
        },
      });
    }
  }

  // ============ Domain AI Classification Events ============

  @OnEvent(NOTIFICATION_EVENTS.DOMAIN_AUTO_CLASSIFIED)
  async handleDomainAutoClassified(event: DomainAutoClassifiedEvent) {
    const groupList =
      event.groupCount > 0 ? event.groupNames.join(', ') : 'no matching groups';

    await this.notificationsService.notifyAdmins({
      type: 'DOMAIN_AUTO_CLASSIFIED',
      priority: 'LOW',
      title: 'Domain Auto-Classified by AI',
      message: `Domain "${event.domainName}" was automatically classified into: ${groupList}. Review in Research Domains.`,
      entityId: event.domainId,
      entityType: 'domain',
      metadata: {
        domainName: event.domainName,
        groupNames: event.groupNames,
      },
    });
  }

  // ============ Pre-Thesis Topic Events ============

  @OnEvent(NOTIFICATION_EVENTS.TOPIC_DEACTIVATED)
  async handleTopicDeactivated(event: TopicDeactivatedEvent) {
    await this.notificationsService.createAndSend({
      userId: event.instructorId,
      type: 'TOPIC_DEACTIVATED',
      priority: 'MEDIUM',
      title: 'Topic Deactivated',
      message: `Your topic "${event.topicTitle}" (${event.topicCode}) has been deactivated by the department.`,
      entityId: event.topicId,
      entityType: 'pre-thesis-topic',
      metadata: {
        topicCode: event.topicCode,
        topicTitle: event.topicTitle,
      },
    });
  }

  @OnEvent(NOTIFICATION_EVENTS.TOPIC_DELETED)
  async handleTopicDeleted(event: TopicDeletedEvent) {
    await this.notificationsService.createAndSend({
      userId: event.instructorId,
      type: 'TOPIC_DELETED',
      priority: 'MEDIUM',
      title: 'Topic Deleted',
      message: `Your topic "${event.topicTitle}" (${event.topicCode}) has been deleted by the department.`,
      entityType: 'pre-thesis-topic',
      metadata: {
        topicCode: event.topicCode,
        topicTitle: event.topicTitle,
      },
    });
  }
}
