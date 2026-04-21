import { Injectable, Logger } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import {
  NotificationPriority,
  NotificationType,
  UserRole,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppConfigService } from '../../shared/services/config.service';
import { NotificationsGateway } from './notifications.gateway';
import type { PeriodTransitionedEvent } from './notification-events';

interface CreateNotificationDto {
  userId: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  entityId?: string;
  entityType?: string;
  metadata?: Prisma.JsonValue;
  sendEmail?: boolean;
}

interface NotifyAdminsDto {
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  entityId?: string;
  entityType?: string;
  metadata?: Prisma.JsonValue;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly mailerService: MailerService,
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
    private readonly configService: AppConfigService,
  ) {}

  // ============ Core: Create + Deliver ============

  async createAndSend(dto: CreateNotificationDto) {
    try {
      // 1. Persist to database
      const notification = await this.prisma.notification.create({
        data: {
          userId: dto.userId,
          type: dto.type,
          priority: dto.priority,
          title: dto.title,
          message: dto.message,
          entityId: dto.entityId,
          entityType: dto.entityType,
          metadata: dto.metadata,
        },
      });

      // 2. Send real-time via WebSocket
      this.gateway.sendToUser(dto.userId, {
        id: notification.id,
        type: notification.type,
        priority: notification.priority,
        title: notification.title,
        message: notification.message,
        entityId: notification.entityId,
        entityType: notification.entityType,
        metadata: notification.metadata,
        isRead: false,
        createdAt: notification.createdAt,
      });

      // 3. Update unread count
      const unreadCount = await this.getUnreadCount(dto.userId);
      this.gateway.sendUnreadCount(dto.userId, unreadCount);

      // 4. Optionally send email
      // if (dto.sendEmail) {
      //   await this.sendEmailNotification(dto);
      // }

      return notification;
    } catch (error) {
      this.logger.error(
        `Failed to create notification: ${error.message}`,
        error.stack,
      );
    }
  }

  // ============ Bulk: Notify All Admins ============

  async notifyAdmins(dto: NotifyAdminsDto) {
    const admins = await this.prisma.user.findMany({
      where: { role: UserRole.ADMIN, isActive: true },
      select: { id: true },
    });

    for (const admin of admins) {
      await this.createAndSend({ ...dto, userId: admin.id });
    }
  }

  // ============ Bulk: Period Transition ============

  async notifyPeriodTransition(event: PeriodTransitionedEvent) {
    let recipientWhere: Prisma.UserWhereInput;
    let notificationType: NotificationType;
    let priority: NotificationPriority = 'HIGH';

    switch (event.newStatus) {
      case 'REGISTRATION':
        notificationType = NotificationType.PERIOD_REGISTRATION_OPEN;
        recipientWhere = {
          role: { in: [UserRole.STUDENT, UserRole.INSTRUCTOR] },
          isActive: true,
        };
        break;
      case 'REVIEW':
        notificationType = NotificationType.PERIOD_REVIEW_STARTED;
        recipientWhere = { role: UserRole.INSTRUCTOR, isActive: true };
        priority = 'MEDIUM';
        break;
      case 'VERIFICATION':
        notificationType = NotificationType.PERIOD_VERIFICATION_STARTED;
        recipientWhere = { role: UserRole.ADMIN, isActive: true };
        priority = 'MEDIUM';
        break;
      case 'EXECUTION':
        notificationType = NotificationType.PERIOD_EXECUTION_STARTED;
        recipientWhere = {
          role: { in: [UserRole.STUDENT, UserRole.INSTRUCTOR] },
          isActive: true,
        };
        break;
      default:
        return;
    }

    const statusLabel =
      event.newStatus.charAt(0) + event.newStatus.slice(1).toLowerCase();
    const title = `Period Update: ${statusLabel}`;
    const message = `Period "${event.periodName}" (${event.periodCode}) has entered the ${statusLabel} phase.`;

    const users = await this.prisma.user.findMany({
      where: recipientWhere,
      select: { id: true },
    });

    // Batch create
    if (users.length > 0) {
      await this.prisma.notification.createMany({
        data: users.map((user) => ({
          userId: user.id,
          type: notificationType,
          priority,
          title,
          message,
          entityId: event.periodId,
          entityType: 'period',
        })),
      });

      // Push via WebSocket
      for (const user of users) {
        this.gateway.sendToUser(user.id, {
          type: notificationType,
          priority,
          title,
          message,
          entityId: event.periodId,
          entityType: 'period',
          isRead: false,
          createdAt: new Date(),
        });
        const count = await this.getUnreadCount(user.id);
        this.gateway.sendUnreadCount(user.id, count);
      }
    }
  }

  // ============ Query: Get User Notifications ============

  async getUserNotifications(
    userId: string,
    filters?: { page?: number; limit?: number; unreadOnly?: boolean },
  ) {
    const where: Prisma.NotificationWhereInput = { userId };
    if (filters?.unreadOnly) {
      where.isRead = false;
    }

    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ============ Query: Unread Count ============

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  // ============ Mutations: Mark as Read ============

  async markAsRead(notificationId: string, userId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    });

    const unreadCount = await this.getUnreadCount(userId);
    this.gateway.sendUnreadCount(userId, unreadCount);

    return { success: true };
  }

  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    this.gateway.sendUnreadCount(userId, 0);

    return { success: true };
  }

  // ============ Email (private) ============

  private async sendEmailNotification(dto: CreateNotificationDto) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: dto.userId },
        select: { email: true, fullName: true },
      });
      if (!user) return;

      await this.mailerService.sendMail({
        to: user.email,
        subject: dto.title,
        html: `
          <h2>${dto.title}</h2>
          <p>Dear ${user.fullName},</p>
          <p>${dto.message}</p>
          <p>Please log in to the system for more details.</p>
          <br/>
          <p>Best regards,<br/>Thesis Management System</p>
        `,
      });
    } catch (error) {
      this.logger.error(`Failed to send email: ${error.message}`);
      // Don't throw — email failure shouldn't block notification
    }
  }

  // ============ Legacy Email Methods (kept for backward compatibility) ============

  async notifyInstructor(registration: {
    topic: {
      instructor: { email: string; fullName: string };
      topicCode: string;
      titleVn: string;
    };
    student: { fullName: string; userId: string; program?: string | null };
    motivationLetter?: string | null;
  }) {
    try {
      await this.mailerService.sendMail({
        to: registration.topic.instructor.email,
        subject: 'New Thesis Application',
        html: `
          <h2>New Thesis Application</h2>
          <p>Dear ${registration.topic.instructor.fullName},</p>
          <p>You have received a new application for your thesis topic:</p>
          <ul>
            <li><strong>Topic:</strong> ${registration.topic.topicCode} - ${registration.topic.titleVn}</li>
            <li><strong>Student:</strong> ${registration.student.fullName} (${registration.student.userId})</li>
            <li><strong>Program:</strong> ${registration.student.program || 'N/A'}</li>
          </ul>
          ${registration.motivationLetter ? `<p><strong>Motivation Letter:</strong><br/>${registration.motivationLetter}</p>` : ''}
          <p>Please log in to the system to review this application.</p>
          <br/>
          <p>Best regards,<br/>Thesis Management System</p>
        `,
      });
      this.logger.log(
        `Notification sent to instructor ${registration.topic.instructor.email}`,
      );
    } catch (error) {
      this.logger.error(`Failed to send email to instructor: ${error.message}`);
    }
  }

  async notifyStudent(registration: {
    status: string;
    student: { email: string; fullName: string };
    topic: { topicCode: string; titleVn: string };
    instructorComment?: string | null;
  }) {
    try {
      const statusMessage = this.getStatusMessage(registration.status);

      await this.mailerService.sendMail({
        to: registration.student.email,
        subject: `Thesis Application Status Update`,
        html: `
          <h2>Application Status Update</h2>
          <p>Dear ${registration.student.fullName},</p>
          <p>Your application status has been updated:</p>
          <ul>
            <li><strong>Topic:</strong> ${registration.topic.topicCode} - ${registration.topic.titleVn}</li>
            <li><strong>Status:</strong> ${statusMessage}</li>
            ${registration.instructorComment ? `<li><strong>Instructor Comment:</strong> ${registration.instructorComment}</li>` : ''}
          </ul>
          <p>Please log in to the system for more details.</p>
          <br/>
          <p>Best regards,<br/>Thesis Management System</p>
        `,
      });
      this.logger.log(
        `Notification sent to student ${registration.student.email}`,
      );
    } catch (error) {
      this.logger.error(`Failed to send email to student: ${error.message}`);
    }
  }

  async notifyInvalidRegistration(registration: {
    status: string;
    student: { email: string; fullName: string };
    topic: { topicCode: string; titleVn: string };
  }) {
    try {
      const statusMessage = this.getStatusMessage(registration.status);

      await this.mailerService.sendMail({
        to: registration.student.email,
        subject: 'Thesis Registration Verification Failed',
        html: `
          <h2>Registration Verification Update</h2>
          <p>Dear ${registration.student.fullName},</p>
          <p>Your thesis registration verification has encountered an issue:</p>
          <ul>
            <li><strong>Topic:</strong> ${registration.topic.topicCode} - ${registration.topic.titleVn}</li>
            <li><strong>Status:</strong> ${statusMessage}</li>
          </ul>
          <p>Please contact the department office for assistance.</p>
          <br/>
          <p>Best regards,<br/>Thesis Management System</p>
        `,
      });
      this.logger.log(
        `Invalid registration notification sent to ${registration.student.email}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send invalid registration email: ${error.message}`,
      );
    }
  }

  async notifyVerificationComplete(
    batchId: string,
    results: {
      total: number;
      verified: number;
      invalidCredits: number;
      notEnrolled: number;
    },
  ) {
    try {
      const departmentEmail = this.configService.get('MAIL_USER');

      await this.mailerService.sendMail({
        to: departmentEmail,
        subject: 'Verification Batch Complete',
        html: `
          <h2>Verification Batch Complete</h2>
          <p>The verification batch ${batchId} has been processed:</p>
          <ul>
            <li><strong>Total Registrations:</strong> ${results.total}</li>
            <li><strong>Verified:</strong> ${results.verified}</li>
            <li><strong>Invalid Credits:</strong> ${results.invalidCredits}</li>
            <li><strong>Not Enrolled:</strong> ${results.notEnrolled}</li>
          </ul>
          <p>Please log in to the system to review the results.</p>
          <br/>
          <p>Best regards,<br/>Thesis Management System</p>
        `,
      });
      this.logger.log(`Verification complete notification sent`);
    } catch (error) {
      this.logger.error(
        `Failed to send verification complete email: ${error.message}`,
      );
    }
  }

  private getStatusMessage(status: string): string {
    const statusMap = {
      PENDING_INSTRUCTOR_REVIEW: 'Pending Instructor Review',
      INSTRUCTOR_ACCEPTED: 'Accepted by Instructor',
      INSTRUCTOR_DENIED: 'Denied by Instructor',
      VERIFIED: 'Verified by Department',
      INVALID_CREDITS: 'Invalid Credits',
      NOT_ENROLLED_EDUSOFT: 'Not Enrolled in EDUSoft',
      DEPARTMENT_REVOKED: 'Revoked by Department',
    };
    return statusMap[status] || status;
  }
}
