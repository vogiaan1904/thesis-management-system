import { Test, TestingModule } from '@nestjs/testing';
import {
  NotificationPriority,
  NotificationType,
  UserRole,
} from '@prisma/client';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import type { PeriodTransitionedEvent } from './notification-events';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: MockPrismaService;
  let gateway: { sendToUser: jest.Mock; sendUnreadCount: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    gateway = { sendToUser: jest.fn(), sendUnreadCount: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsGateway, useValue: gateway },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // createAndSend
  // ============================================================

  describe('createAndSend', () => {
    const baseDto = {
      userId: 'user-1',
      type: NotificationType.NEW_APPLICATION,
      priority: NotificationPriority.HIGH,
      title: 'Test Title',
      message: 'Test Message',
    };

    it('should persist notification, send via WebSocket, update unread count, and return notification', async () => {
      const createdNotification = {
        id: 'notif-1',
        ...baseDto,
        entityId: null,
        entityType: null,
        metadata: null,
        isRead: false,
        readAt: null,
        createdAt: new Date('2026-01-01'),
      };

      prisma.notification.create.mockResolvedValue(createdNotification);
      prisma.notification.count.mockResolvedValue(5);

      const result = await service.createAndSend(baseDto);

      // 1. Persisted to DB
      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          type: NotificationType.NEW_APPLICATION,
          priority: NotificationPriority.HIGH,
          title: 'Test Title',
          message: 'Test Message',
        }),
      });

      // 2. Sent via WebSocket
      expect(gateway.sendToUser).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          id: 'notif-1',
          type: NotificationType.NEW_APPLICATION,
          isRead: false,
        }),
      );

      // 3. Updated unread count
      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
      });
      expect(gateway.sendUnreadCount).toHaveBeenCalledWith('user-1', 5);

      // 4. Returns notification
      expect(result).toEqual(createdNotification);
    });

    it('should pass entityId, entityType, and metadata when provided', async () => {
      const dtoWithExtras = {
        ...baseDto,
        entityId: 'entity-123',
        entityType: 'application',
        metadata: { key: 'value' },
      };

      const createdNotification = {
        id: 'notif-2',
        ...dtoWithExtras,
        isRead: false,
        readAt: null,
        createdAt: new Date(),
      };

      prisma.notification.create.mockResolvedValue(createdNotification);
      prisma.notification.count.mockResolvedValue(1);

      const result = await service.createAndSend(dtoWithExtras);

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityId: 'entity-123',
          entityType: 'application',
          metadata: { key: 'value' },
        }),
      });

      expect(gateway.sendToUser).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          entityId: 'entity-123',
          entityType: 'application',
          metadata: { key: 'value' },
        }),
      );

      expect(result).toEqual(createdNotification);
    });

    it('should catch errors, log them, and return undefined', async () => {
      prisma.notification.create.mockRejectedValue(
        new Error('DB connection failed'),
      );

      const result = await service.createAndSend(baseDto);

      expect(result).toBeUndefined();
      // Gateway should not be called when create fails
      expect(gateway.sendToUser).not.toHaveBeenCalled();
      expect(gateway.sendUnreadCount).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // notifyAdmins
  // ============================================================

  describe('notifyAdmins', () => {
    const adminDto = {
      type: NotificationType.BATCH_PROCESSING_COMPLETE,
      priority: NotificationPriority.HIGH,
      title: 'Batch Complete',
      message: 'Batch processing has finished.',
    };

    it('should send notification to all active admins', async () => {
      const admins = [{ id: 'admin-1' }, { id: 'admin-2' }, { id: 'admin-3' }];
      prisma.user.findMany.mockResolvedValue(admins);

      // Mock createAndSend indirectly via prisma
      prisma.notification.create.mockResolvedValue({
        id: 'notif-x',
        ...adminDto,
        userId: 'admin-x',
        entityId: null,
        entityType: null,
        metadata: null,
        isRead: false,
        readAt: null,
        createdAt: new Date(),
      });
      prisma.notification.count.mockResolvedValue(0);

      await service.notifyAdmins(adminDto);

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { role: UserRole.ADMIN, isActive: true },
        select: { id: true },
      });

      // createAndSend called once per admin
      expect(prisma.notification.create).toHaveBeenCalledTimes(3);
    });

    it('should handle no admins found (empty array)', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      await service.notifyAdmins(adminDto);

      expect(prisma.user.findMany).toHaveBeenCalled();
      expect(prisma.notification.create).not.toHaveBeenCalled();
    });

    it('should pass entityId, entityType, metadata to createAndSend per admin', async () => {
      const dtoWithEntity = {
        ...adminDto,
        entityId: 'batch-99',
        entityType: 'batch',
        metadata: { count: 10 },
      };
      prisma.user.findMany.mockResolvedValue([{ id: 'admin-1' }]);
      prisma.notification.create.mockResolvedValue({
        id: 'notif-x',
        ...dtoWithEntity,
        userId: 'admin-1',
        isRead: false,
        readAt: null,
        createdAt: new Date(),
      });
      prisma.notification.count.mockResolvedValue(0);

      await service.notifyAdmins(dtoWithEntity);

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'admin-1',
          entityId: 'batch-99',
          entityType: 'batch',
          metadata: { count: 10 },
        }),
      });
    });
  });

  // ============================================================
  // notifyPeriodTransition
  // ============================================================

  describe('notifyPeriodTransition', () => {
    const baseEvent: PeriodTransitionedEvent = {
      periodId: 'period-1',
      periodCode: 'SEM2-2525',
      periodName: 'Semester 2 2025',
      newStatus: 'REGISTRATION',
    };

    it('should notify students and instructors for REGISTRATION status', async () => {
      const users = [{ id: 'user-1' }, { id: 'user-2' }];
      prisma.user.findMany.mockResolvedValue(users);
      prisma.notification.createMany.mockResolvedValue({ count: 2 });
      prisma.notification.count.mockResolvedValue(1);

      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'REGISTRATION',
      });

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          role: { in: [UserRole.STUDENT, UserRole.INSTRUCTOR] },
          isActive: true,
        },
        select: { id: true },
      });

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            userId: 'user-1',
            type: NotificationType.PERIOD_REGISTRATION_OPEN,
            priority: 'HIGH',
            entityId: 'period-1',
            entityType: 'period',
          }),
          expect.objectContaining({
            userId: 'user-2',
            type: NotificationType.PERIOD_REGISTRATION_OPEN,
          }),
        ]),
      });

      // WebSocket push per user
      expect(gateway.sendToUser).toHaveBeenCalledTimes(2);
      expect(gateway.sendUnreadCount).toHaveBeenCalledTimes(2);
    });

    it('should notify instructors only for REVIEW status with MEDIUM priority', async () => {
      const users = [{ id: 'inst-1' }];
      prisma.user.findMany.mockResolvedValue(users);
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.notification.count.mockResolvedValue(3);

      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'REVIEW',
      });

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { role: UserRole.INSTRUCTOR, isActive: true },
        select: { id: true },
      });

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            type: NotificationType.PERIOD_REVIEW_STARTED,
            priority: 'MEDIUM',
          }),
        ],
      });
    });

    it('should notify admins only for VERIFICATION status with MEDIUM priority', async () => {
      const users = [{ id: 'admin-1' }];
      prisma.user.findMany.mockResolvedValue(users);
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.notification.count.mockResolvedValue(0);

      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'VERIFICATION',
      });

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { role: UserRole.ADMIN, isActive: true },
        select: { id: true },
      });

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            type: NotificationType.PERIOD_VERIFICATION_STARTED,
            priority: 'MEDIUM',
          }),
        ],
      });
    });

    it('should notify students and instructors for EXECUTION status', async () => {
      const users = [{ id: 'u-1' }, { id: 'u-2' }, { id: 'u-3' }];
      prisma.user.findMany.mockResolvedValue(users);
      prisma.notification.createMany.mockResolvedValue({ count: 3 });
      prisma.notification.count.mockResolvedValue(2);

      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'EXECUTION',
      });

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          role: { in: [UserRole.STUDENT, UserRole.INSTRUCTOR] },
          isActive: true,
        },
        select: { id: true },
      });

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            type: NotificationType.PERIOD_EXECUTION_STARTED,
            priority: 'HIGH',
          }),
        ]),
      });

      expect(gateway.sendToUser).toHaveBeenCalledTimes(3);
      expect(gateway.sendUnreadCount).toHaveBeenCalledTimes(3);
    });

    it('should return early without querying for unknown/default status', async () => {
      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'ARCHIVED',
      });

      expect(prisma.user.findMany).not.toHaveBeenCalled();
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
      expect(gateway.sendToUser).not.toHaveBeenCalled();
    });

    it('should not create notifications or send WebSocket when no users found', async () => {
      prisma.user.findMany.mockResolvedValue([]);

      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'REGISTRATION',
      });

      expect(prisma.user.findMany).toHaveBeenCalled();
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
      expect(gateway.sendToUser).not.toHaveBeenCalled();
    });

    it('should generate correct title and message with proper casing', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'u-1' }]);
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.notification.count.mockResolvedValue(0);

      await service.notifyPeriodTransition({
        ...baseEvent,
        newStatus: 'REGISTRATION',
      });

      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            title: 'Period Update: Registration',
            message:
              'Period "Semester 2 2025" (SEM2-2525) has entered the Registration phase.',
          }),
        ],
      });
    });
  });

  // ============================================================
  // getUserNotifications
  // ============================================================

  describe('getUserNotifications', () => {
    it('should return paginated notifications with default pagination', async () => {
      const notifications = [
        { id: 'n-1', title: 'Notif 1' },
        { id: 'n-2', title: 'Notif 2' },
      ];
      prisma.notification.findMany.mockResolvedValue(notifications);
      prisma.notification.count.mockResolvedValue(2);

      const result = await service.getUserNotifications('user-1');

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });

      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });

      expect(result).toEqual({
        data: notifications,
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      });
    });

    it('should apply custom pagination (page 2, limit 10)', async () => {
      prisma.notification.findMany.mockResolvedValue([]);
      prisma.notification.count.mockResolvedValue(25);

      const result = await service.getUserNotifications('user-1', {
        page: 2,
        limit: 10,
      });

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });

      expect(result).toEqual({
        data: [],
        meta: { total: 25, page: 2, limit: 10, totalPages: 3 },
      });
    });

    it('should filter by unreadOnly when set', async () => {
      prisma.notification.findMany.mockResolvedValue([]);
      prisma.notification.count.mockResolvedValue(0);

      await service.getUserNotifications('user-1', { unreadOnly: true });

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });

      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
      });
    });

    it('should return empty results correctly', async () => {
      prisma.notification.findMany.mockResolvedValue([]);
      prisma.notification.count.mockResolvedValue(0);

      const result = await service.getUserNotifications('user-empty');

      expect(result).toEqual({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });
    });
  });

  // ============================================================
  // getUnreadCount
  // ============================================================

  describe('getUnreadCount', () => {
    it('should return the count of unread notifications', async () => {
      prisma.notification.count.mockResolvedValue(7);

      const result = await service.getUnreadCount('user-1');

      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
      });
      expect(result).toBe(7);
    });

    it('should return 0 when no unread notifications', async () => {
      prisma.notification.count.mockResolvedValue(0);

      const result = await service.getUnreadCount('user-1');

      expect(result).toBe(0);
    });
  });

  // ============================================================
  // markAsRead
  // ============================================================

  describe('markAsRead', () => {
    it('should update notification, send new unread count via WebSocket, and return success', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 1 });
      prisma.notification.count.mockResolvedValue(3);

      const result = await service.markAsRead('notif-1', 'user-1');

      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { id: 'notif-1', userId: 'user-1' },
        data: expect.objectContaining({ isRead: true }),
      });

      // readAt should be a Date
      const callData = prisma.notification.updateMany.mock.calls[0][0].data;
      expect(callData.readAt).toBeInstanceOf(Date);

      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
      });
      expect(gateway.sendUnreadCount).toHaveBeenCalledWith('user-1', 3);

      expect(result).toEqual({ success: true });
    });
  });

  // ============================================================
  // markAllAsRead
  // ============================================================

  describe('markAllAsRead', () => {
    it('should update all unread notifications, send 0 unread count, and return success', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 10 });

      const result = await service.markAllAsRead('user-1');

      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
        data: expect.objectContaining({ isRead: true }),
      });

      const callData = prisma.notification.updateMany.mock.calls[0][0].data;
      expect(callData.readAt).toBeInstanceOf(Date);

      expect(gateway.sendUnreadCount).toHaveBeenCalledWith('user-1', 0);

      expect(result).toEqual({ success: true });
    });
  });
});
