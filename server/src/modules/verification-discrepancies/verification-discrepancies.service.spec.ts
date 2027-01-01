import { Test } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { VerificationDiscrepanciesService } from './verification-discrepancies.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import {
  DiscrepancyType,
  DiscrepancyStatus,
  DiscrepancyAction,
  CourseType,
  PreThesisApplicationStatus,
  ThesisEnrollmentStatus,
} from '@prisma/client';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

const ADMIN_ID = 'admin-1';
const DISCREPANCY_ID = 'disc-1';
const ENTITY_ID = 'entity-1';

function makeDiscrepancy(overrides = {}) {
  return {
    id: DISCREPANCY_ID,
    periodId: 'period-1',
    courseType: CourseType.PRE_THESIS,
    batchId: 'batch-1',
    discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
    studentId: 'ITCSIU22001',
    studentName: 'Test Student',
    relatedEntityId: ENTITY_ID,
    status: DiscrepancyStatus.PENDING,
    action: null,
    resolution: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe('VerificationDiscrepanciesService', () => {
  let service: VerificationDiscrepanciesService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    const module = await Test.createTestingModule({
      providers: [
        VerificationDiscrepanciesService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get(VerificationDiscrepanciesService);
  });

  // ========================================================================
  // resolveWithAction
  // ========================================================================
  describe('resolveWithAction', () => {
    it('should throw NotFoundException for non-existent discrepancy', async () => {
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(null);

      await expect(
        service.resolveWithAction(
          DISCREPANCY_ID,
          DiscrepancyAction.REMOVE_APPLICATION,
          'note',
          ADMIN_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if discrepancy is already resolved', async () => {
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(
        makeDiscrepancy({ status: DiscrepancyStatus.RESOLVED }),
      );

      await expect(
        service.resolveWithAction(
          DISCREPANCY_ID,
          DiscrepancyAction.REMOVE_APPLICATION,
          'note',
          ADMIN_ID,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for Type A actions on Type A discrepancies', async () => {
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(
        makeDiscrepancy({
          discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          relatedEntityId: null,
        }),
      );

      await expect(
        service.resolveWithAction(
          DISCREPANCY_ID,
          DiscrepancyAction.REMOVE_APPLICATION,
          'note',
          ADMIN_ID,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for Type A actions (RESOLVE/IGNORE) on Type B discrepancies', async () => {
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(
        makeDiscrepancy(),
      );

      await expect(
        service.resolveWithAction(
          DISCREPANCY_ID,
          DiscrepancyAction.RESOLVE,
          'note',
          ADMIN_ID,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    // ── REMOVE_APPLICATION (Pre-Thesis) ──
    it('should revoke pre-thesis application and free topic slot', async () => {
      const discrepancy = makeDiscrepancy();
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(discrepancy);
      prisma.verificationDiscrepancy.update.mockResolvedValue({
        ...discrepancy,
        status: DiscrepancyStatus.RESOLVED,
        action: DiscrepancyAction.REMOVE_APPLICATION,
      });

      const application = {
        id: ENTITY_ID,
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        student: { id: 'student-uuid', fullName: 'Test Student' },
        topic: {
          id: 'topic-1',
          topicCode: 'T001',
          title: 'Test Topic',
          instructorId: 'instr-1',
        },
      };
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.preThesisApplication.update.mockResolvedValue({
        ...application,
        status: PreThesisApplicationStatus.ADMIN_REVOKED,
      });
      prisma.preThesisTopic.update.mockResolvedValue({});

      await service.resolveWithAction(
        DISCREPANCY_ID,
        DiscrepancyAction.REMOVE_APPLICATION,
        'Student not enrolled',
        ADMIN_ID,
      );

      // Discrepancy updated
      expect(prisma.verificationDiscrepancy.update).toHaveBeenCalledWith({
        where: { id: DISCREPANCY_ID },
        data: expect.objectContaining({
          status: DiscrepancyStatus.RESOLVED,
          action: DiscrepancyAction.REMOVE_APPLICATION,
        }),
      });

      // Application revoked via transaction
      expect(prisma.preThesisApplication.update).toHaveBeenCalledWith({
        where: { id: ENTITY_ID },
        data: expect.objectContaining({
          status: PreThesisApplicationStatus.ADMIN_REVOKED,
        }),
      });

      // Topic slot decremented
      expect(prisma.preThesisTopic.update).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
        data: expect.objectContaining({
          currentStudents: { decrement: 1 },
        }),
      });

      // Notification emitted
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_REVOKED,
        expect.objectContaining({
          applicationId: ENTITY_ID,
          studentId: 'student-uuid',
        }),
      );
    });

    // ── REMOVE_APPLICATION (Thesis) ──
    it('should revoke thesis enrollment', async () => {
      const discrepancy = makeDiscrepancy({ courseType: CourseType.THESIS });
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(discrepancy);
      prisma.verificationDiscrepancy.update.mockResolvedValue({
        ...discrepancy,
        status: DiscrepancyStatus.RESOLVED,
      });

      const thesis = {
        id: ENTITY_ID,
        studentId: 'student-uuid',
        instructorId: 'instr-1',
        thesisTitle: 'My Thesis',
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        enrollmentStatus: ThesisEnrollmentStatus.ADMIN_REVOKED,
      });

      await service.resolveWithAction(
        DISCREPANCY_ID,
        DiscrepancyAction.REMOVE_APPLICATION,
        'Not enrolled in EDUSoft',
        ADMIN_ID,
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: ENTITY_ID },
        data: expect.objectContaining({
          enrollmentStatus: ThesisEnrollmentStatus.ADMIN_REVOKED,
        }),
      });

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.ENROLLMENT_REVOKED,
        expect.objectContaining({
          enrollmentId: ENTITY_ID,
          studentId: 'student-uuid',
        }),
      );
    });

    it.each([
      ['drop an IN_PROGRESS', 'IN_PROGRESS', 'DROPPED'],
      ['keep the status of a graded', 'COMPLETED', undefined],
    ])(
      'should %s thesis when its enrollment is revoked',
      async (_behavior, status, savedStatus) => {
        prisma.verificationDiscrepancy.findUnique.mockResolvedValue(
          makeDiscrepancy({ courseType: CourseType.THESIS }),
        );
        prisma.thesis.findUnique.mockResolvedValue({ id: ENTITY_ID, status });

        await service.resolveWithAction(
          DISCREPANCY_ID,
          DiscrepancyAction.REMOVE_APPLICATION,
          'Not enrolled in EDUSoft',
          ADMIN_ID,
        );

        expect(prisma.thesis.update.mock.calls[0][0].data.status).toBe(
          savedStatus,
        );
      },
    );

    // ── GRANT_EXEMPTION (Pre-Thesis) ──
    it('should revert pre-thesis application to INSTRUCTOR_ACCEPTED', async () => {
      const discrepancy = makeDiscrepancy();
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(discrepancy);
      prisma.verificationDiscrepancy.update.mockResolvedValue({
        ...discrepancy,
        status: DiscrepancyStatus.RESOLVED,
      });
      prisma.preThesisApplication.update.mockResolvedValue({});

      await service.resolveWithAction(
        DISCREPANCY_ID,
        DiscrepancyAction.GRANT_EXEMPTION,
        'Late registration confirmed',
        ADMIN_ID,
      );

      expect(prisma.preThesisApplication.update).toHaveBeenCalledWith({
        where: { id: ENTITY_ID },
        data: expect.objectContaining({
          status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
          adminComment: 'Late registration confirmed',
        }),
      });
    });

    // ── GRANT_EXEMPTION (Thesis) ──
    it('should revert thesis enrollment to PENDING_VERIFICATION', async () => {
      const discrepancy = makeDiscrepancy({ courseType: CourseType.THESIS });
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(discrepancy);
      prisma.verificationDiscrepancy.update.mockResolvedValue({
        ...discrepancy,
        status: DiscrepancyStatus.RESOLVED,
      });
      prisma.thesis.update.mockResolvedValue({});

      await service.resolveWithAction(
        DISCREPANCY_ID,
        DiscrepancyAction.GRANT_EXEMPTION,
        'Confirmed with registrar',
        ADMIN_ID,
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: ENTITY_ID },
        data: expect.objectContaining({
          enrollmentStatus: ThesisEnrollmentStatus.PENDING_VERIFICATION,
        }),
      });
    });

    // ── AWAITING_STUDENT ──
    it('should keep discrepancy PENDING and save note', async () => {
      const discrepancy = makeDiscrepancy();
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(discrepancy);
      prisma.verificationDiscrepancy.update.mockResolvedValue({
        ...discrepancy,
        resolution: 'Contacted student via email',
        action: DiscrepancyAction.AWAITING_STUDENT,
      });

      await service.resolveWithAction(
        DISCREPANCY_ID,
        DiscrepancyAction.AWAITING_STUDENT,
        'Contacted student via email',
        ADMIN_ID,
      );

      expect(prisma.verificationDiscrepancy.update).toHaveBeenCalledWith({
        where: { id: DISCREPANCY_ID },
        data: expect.objectContaining({
          status: DiscrepancyStatus.PENDING,
          action: DiscrepancyAction.AWAITING_STUDENT,
          resolution: 'Contacted student via email',
          resolvedAt: null,
        }),
      });

      // No linked entity changes
      expect(prisma.preThesisApplication.update).not.toHaveBeenCalled();
      expect(prisma.thesis.update).not.toHaveBeenCalled();
    });

    // ── RESOLVE (Type A) ──
    it('should resolve Type A discrepancy with note only', async () => {
      const discrepancy = makeDiscrepancy({
        discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
        relatedEntityId: null,
      });
      prisma.verificationDiscrepancy.findUnique.mockResolvedValue(discrepancy);
      prisma.verificationDiscrepancy.update.mockResolvedValue({
        ...discrepancy,
        status: DiscrepancyStatus.RESOLVED,
      });

      await service.resolveWithAction(
        DISCREPANCY_ID,
        DiscrepancyAction.RESOLVE,
        'Student dropped the course',
        ADMIN_ID,
      );

      expect(prisma.verificationDiscrepancy.update).toHaveBeenCalledWith({
        where: { id: DISCREPANCY_ID },
        data: expect.objectContaining({
          status: DiscrepancyStatus.RESOLVED,
          action: DiscrepancyAction.RESOLVE,
          resolution: 'Student dropped the course',
        }),
      });

      // No linked entity changes for Type A
      expect(prisma.preThesisApplication.update).not.toHaveBeenCalled();
    });
  });

  // ========================================================================
  // bulkResolveWithAction
  // ========================================================================
  describe('bulkResolveWithAction', () => {
    it('should throw if no pending discrepancies found', async () => {
      prisma.verificationDiscrepancy.findMany.mockResolvedValue([]);

      await expect(
        service.bulkResolveWithAction(
          ['id1'],
          DiscrepancyAction.REMOVE_APPLICATION,
          'note',
          ADMIN_ID,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw if action type mismatch in bulk', async () => {
      prisma.verificationDiscrepancy.findMany.mockResolvedValue([
        makeDiscrepancy({
          discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          relatedEntityId: null,
        }),
      ]);

      await expect(
        service.bulkResolveWithAction(
          [DISCREPANCY_ID],
          DiscrepancyAction.REMOVE_APPLICATION,
          'note',
          ADMIN_ID,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should bulk remove applications', async () => {
      const discrepancies = [
        makeDiscrepancy({ id: 'disc-1', relatedEntityId: 'entity-1' }),
        makeDiscrepancy({ id: 'disc-2', relatedEntityId: 'entity-2' }),
      ];
      prisma.verificationDiscrepancy.findMany.mockResolvedValue(discrepancies);
      prisma.verificationDiscrepancy.updateMany.mockResolvedValue({ count: 2 });

      // Mock application lookups
      prisma.preThesisApplication.findUnique.mockResolvedValue({
        id: 'entity-1',
        status: PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
        student: { id: 'student-uuid', fullName: 'Student' },
        topic: {
          id: 'topic-1',
          topicCode: 'T001',
          title: 'Topic',
          instructorId: 'instr-1',
        },
      });
      prisma.preThesisApplication.update.mockResolvedValue({});

      const result = await service.bulkResolveWithAction(
        ['disc-1', 'disc-2'],
        DiscrepancyAction.REMOVE_APPLICATION,
        'Bulk removal',
        ADMIN_ID,
      );

      expect(result.count).toBe(2);
      expect(prisma.verificationDiscrepancy.updateMany).toHaveBeenCalled();
    });
  });
});
