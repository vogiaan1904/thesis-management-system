import { Injectable, Logger } from '@nestjs/common';
import {
  NotificationPriority,
  NotificationType,
  UserRole,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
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
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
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
}
