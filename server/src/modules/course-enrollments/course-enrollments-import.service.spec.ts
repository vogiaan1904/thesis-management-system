import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BatchStatus, CourseType } from '@prisma/client';
import * as XLSX from 'xlsx';
import { CourseEnrollmentsService } from './course-enrollments.service';
import { CourseEnrollmentsGateway } from './course-enrollments.gateway';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';
import { VerificationDiscrepanciesService } from '../verification-discrepancies/verification-discrepancies.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';

type Cell = string | number;
type Sheets = Record<string, Cell[][]>;

const STUDENT = 'ITCSIU20001';
const HEADER = ['No.', 'Student ID', 'Full name', 'Credits'];

// (126 - 10) x 0.9, rounded up: a student needs 105 credits (DOCUMENT.md, Step 0.1)
const REQUIREMENT = {
  totalRequiredCredits: 126,
  thesisCourseCredits: 10,
  minimumPercentage: 0.9,
};

function toXlsx(sheets: Sheets): Buffer {
  const workbook = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

describe('CourseEnrollmentsService.processEnrollmentExcel', () => {
  let service: CourseEnrollmentsService;
  let prisma: MockPrismaService;
  let storage: {
    BUCKETS: { ENROLLMENT_FILES: string };
    downloadFile: jest.Mock;
    deleteFile: jest.Mock;
  };
  let gateway: { notifyBatchCompleted: jest.Mock };
  let discrepancies: { detectDiscrepancies: jest.Mock };
  /** CourseEnrollment rows as the database would hold them, by student ID. */
  let saved: Map<string, { studentName?: string; credits: number | null }>;

  beforeEach(async () => {
    prisma = createMockPrismaService();
    storage = {
      BUCKETS: { ENROLLMENT_FILES: 'enrollment-files' },
      downloadFile: jest.fn(),
      deleteFile: jest.fn().mockResolvedValue(undefined),
    };
    gateway = { notifyBatchCompleted: jest.fn() };
    discrepancies = {
      detectDiscrepancies: jest.fn().mockResolvedValue(undefined),
    };

    saved = new Map();
    prisma.courseEnrollment.upsert.mockImplementation(
      async ({ where, create, update }) => {
        const { studentId } = where.periodId_courseType_studentId;
        const existing = saved.get(studentId);
        const row = existing ? { ...existing, ...update } : create;
        saved.set(studentId, row);
        return row;
      },
    );
    prisma.batchCreditRequirement.findUnique.mockResolvedValue(REQUIREMENT);

    const module = await Test.createTestingModule({
      providers: [
        CourseEnrollmentsService,
        CreditCheckerService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
        {
          provide: getQueueToken('enrollment-queue'),
          useValue: { add: jest.fn() },
        },
        { provide: CourseEnrollmentsGateway, useValue: gateway },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
        {
          provide: VerificationDiscrepanciesService,
          useValue: discrepancies,
        },
      ],
    }).compile();
    module.useLogger(false);

    service = module.get(CourseEnrollmentsService);
  });

  function importSheets(
    sheets: Sheets,
    {
      courseType = CourseType.PRE_THESIS as CourseType,
      periodStatus = 'VERIFICATION',
    } = {},
  ) {
    const batch = { id: 'batch-1', periodId: 'period-1', courseType };
    prisma.enrollmentBatch.findUnique.mockResolvedValue(batch);
    prisma.enrollmentBatch.update.mockResolvedValue(batch);
    prisma.period.findUnique.mockResolvedValue({ status: periodStatus });
    storage.downloadFile.mockResolvedValue(toXlsx(sheets));
    return service.processEnrollmentExcel('batch-1', 'file.xlsx');
  }

  const importRows = (
    rows: Cell[][],
    options?: Parameters<typeof importSheets>[1],
  ) => importSheets({ Data: rows }, options);

  const batchStatuses = () =>
    prisma.enrollmentBatch.update.mock.calls.map(([arg]) => arg.data.status);

  const announcedStatuses = () =>
    gateway.notifyBatchCompleted.mock.calls.map(([, status]) => status);

  beforeEach(() => {
    prisma.preThesisApplication.findMany.mockResolvedValue([]);
    prisma.thesis.findMany.mockResolvedValue([]);
  });

  describe('reading the file', () => {
    it('should save each student with name and credits', async () => {
      await importRows([
        ['INTERNATIONAL UNIVERSITY'],
        [],
        HEADER,
        [1, 'ITCSIU20001', 'Nguyen Van A', 110],
        [2, 'ITITIU20002', 'Tran Thi B', 98],
      ]);

      expect(saved.size).toBe(2);
      expect(saved.get('ITCSIU20001')).toMatchObject({
        studentName: 'Nguyen Van A',
        credits: 110,
      });
      expect(saved.get('ITITIU20002')).toMatchObject({
        studentName: 'Tran Thi B',
        credits: 98,
      });
    });

    it('should read the Vietnamese headers EDUSoft exports', async () => {
      await importRows([
        ['MSSV', 'STCTL', 'HoTen'],
        [STUDENT, 110, 'Nguyen Van A'],
      ]);

      expect(saved.get(STUDENT)).toMatchObject({
        studentName: 'Nguyen Van A',
        credits: 110,
      });
    });

    it('should join a name split across merged columns', async () => {
      await importRows([
        ['Student ID', 'Full name', '', 'Date of birth', 'Credits'],
        [STUDENT, 'Nguyen Van', 'A', '01/01/2002', 110],
      ]);

      expect(saved.get(STUDENT)).toMatchObject({
        studentName: 'Nguyen Van A',
        credits: 110,
      });
    });

    it('should keep other columns out of the name when a blank header follows Credits', async () => {
      await importRows([
        ['Student ID', 'Full name', 'Credits', '', 'Note'],
        [STUDENT, 'Nguyen Van A', 110, 'x', 'n'],
      ]);

      expect(saved.get(STUDENT)).toMatchObject({
        studentName: 'Nguyen Van A',
        credits: 110,
      });
    });

    it('should follow the columns of each repeated section', async () => {
      await importRows([
        ['Student ID', 'Full name', 'Credits'],
        ['ITCSIU20001', 'Nguyen Van A', 110],
        [],
        ['Credits', 'Student ID', 'Full name'],
        [98, 'ITITIU20002', 'Tran Thi B'],
      ]);

      expect(saved.get('ITCSIU20001')).toMatchObject({ credits: 110 });
      expect(saved.get('ITITIU20002')).toMatchObject({
        studentName: 'Tran Thi B',
        credits: 98,
      });
    });

    it('should use the sheet that has the student list', async () => {
      await importSheets({
        Cover: [['Report']],
        Students: [HEADER, [1, STUDENT, 'Nguyen Van A', 110]],
      });

      expect([...saved.keys()]).toEqual([STUDENT]);
    });

    it('should normalize student IDs and skip rows that have none', async () => {
      await importRows([
        HEADER,
        [1, ' itcsiu20001 ', 'Nguyen Van A', 110],
        ['Total', '1 student', '', ''],
      ]);

      expect([...saved.keys()]).toEqual(['ITCSIU20001']);
    });

    it.each(['', 'N/A', '-'])(
      'should save %j credits as missing',
      async (credits) => {
        await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', credits]]);

        expect(saved.get(STUDENT).credits).toBeNull();
      },
    );

    it('should save credits as missing when the file has no Credits column', async () => {
      await importRows([
        ['Student ID', 'Full name'],
        [STUDENT, 'Nguyen Van A'],
      ]);

      expect(saved.get(STUDENT).credits).toBeNull();
    });

    it.each(['', 'N/A'])(
      'should keep credits an admin entered when the new file has %j',
      async (credits) => {
        saved.set(STUDENT, { credits: 110 });

        await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', credits]]);

        expect(saved.get(STUDENT).credits).toBe(110);
      },
    );
  });

  describe('verifying pre-thesis applications', () => {
    const application = {
      id: 'app-1',
      studentId: 'user-1',
      topicId: 'topic-1',
      student: { id: 'user-1', userId: STUDENT },
    };
    const applicationUpdate = () =>
      prisma.preThesisApplication.update.mock.calls[0]?.[0].data;

    beforeEach(() => {
      prisma.preThesisApplication.findMany.mockResolvedValue([application]);
    });

    it('should verify a student with exactly the minimum credits and create the pre-thesis', async () => {
      await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', 105]]);

      expect(applicationUpdate()).toMatchObject({
        status: 'VERIFIED',
        creditsVerified: 105,
      });
      expect(prisma.preThesis.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: {
            periodId: 'period-1',
            studentId: 'user-1',
            topicId: 'topic-1',
            applicationId: 'app-1',
          },
        }),
      );
    });

    it('should mark a student one credit short as INVALID_CREDITS', async () => {
      await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', 104]]);

      expect(applicationUpdate()).toMatchObject({
        status: 'INVALID_CREDITS',
        creditsVerified: 104,
      });
      expect(prisma.preThesis.upsert).not.toHaveBeenCalled();
    });

    it('should mark a student missing from the file as NOT_ENROLLED_EDUSOFT', async () => {
      await importRows([HEADER, [1, 'ITITIU20002', 'Tran Thi B', 110]]);

      expect(applicationUpdate()).toMatchObject({
        status: 'NOT_ENROLLED_EDUSOFT',
      });
    });

    it.each(['', 'N/A'])(
      'should wait for a manual credit update when credits are %j',
      async (credits) => {
        await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', credits]]);

        expect(applicationUpdate()).toMatchObject({
          status: 'PENDING_CREDIT_UPDATE',
        });
      },
    );

    it('should verify against credits an admin entered when the file leaves them blank', async () => {
      saved.set(STUDENT, { credits: 110 });

      await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', '']]);

      expect(applicationUpdate()).toMatchObject({
        status: 'VERIFIED',
        creditsVerified: 110,
      });
    });

    it('should prefer credits from the file over the stored ones', async () => {
      saved.set(STUDENT, { credits: 110 });

      await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', 90]]);

      expect(applicationUpdate()).toMatchObject({
        status: 'INVALID_CREDITS',
        creditsVerified: 90,
      });
    });

    it('should only report discrepancies while the period is in REGISTRATION', async () => {
      await importRows([HEADER, [1, STUDENT, 'Nguyen Van A', 110]], {
        periodStatus: 'REGISTRATION',
      });

      expect(prisma.preThesisApplication.update).not.toHaveBeenCalled();
      expect(prisma.preThesis.upsert).not.toHaveBeenCalled();
      expect(discrepancies.detectDiscrepancies).toHaveBeenCalledWith('batch-1');
    });
  });

  describe('verifying theses', () => {
    it.each([
      ['VERIFIED', STUDENT, 105],
      ['INVALID_CREDITS', STUDENT, 104],
      ['PENDING_CREDIT_UPDATE', STUDENT, ''],
      ['NOT_ENROLLED_EDUSOFT', 'ITITIU20002', 110],
    ])(
      'should set enrollment to %s for a file with %s and %j credits',
      async (expected, studentId, credits) => {
        prisma.thesis.findMany.mockResolvedValue([
          { id: 'thesis-1', studentId: 'user-1', studentUserId: STUDENT },
        ]);

        await importRows([HEADER, [1, studentId, 'Nguyen Van A', credits]], {
          courseType: CourseType.THESIS,
        });

        expect(prisma.thesis.update).toHaveBeenCalledTimes(1);
        expect(prisma.thesis.update.mock.calls[0][0]).toMatchObject({
          where: { id: 'thesis-1' },
          data: { enrollmentStatus: expected },
        });
        expect(prisma.preThesis.upsert).not.toHaveBeenCalled();
      },
    );
  });

  describe('batch outcome', () => {
    const rows = [HEADER, [1, STUDENT, 'Nguyen Van A', 110]];

    it('should complete the batch, announce it, and remove the file', async () => {
      await importRows(rows);

      expect(batchStatuses()).toEqual([
        BatchStatus.PROCESSING,
        BatchStatus.COMPLETED,
      ]);
      expect(gateway.notifyBatchCompleted).toHaveBeenCalledWith(
        'batch-1',
        BatchStatus.COMPLETED,
        CourseType.PRE_THESIS,
        1,
      );
      expect(storage.deleteFile).toHaveBeenCalledWith(
        'enrollment-files',
        'file.xlsx',
      );
    });

    it('should only report FAILED when a step after saving fails', async () => {
      discrepancies.detectDiscrepancies.mockRejectedValue(new Error('boom'));

      await expect(importRows(rows)).rejects.toThrow('boom');

      expect(batchStatuses()).toEqual([
        BatchStatus.PROCESSING,
        BatchStatus.FAILED,
      ]);
      expect(announcedStatuses()).toEqual([BatchStatus.FAILED]);
    });

    it('should still complete when the file cannot be removed', async () => {
      storage.deleteFile.mockRejectedValue(new Error('storage down'));

      await importRows(rows);

      expect(batchStatuses()).toEqual([
        BatchStatus.PROCESSING,
        BatchStatus.COMPLETED,
      ]);
    });

    it.each([
      ['a student ID', [['Name', 'Credits']], 'Student ID'],
      ['a name', [['Student ID', 'Credits']], 'Full Name'],
    ])(
      'should fail the batch when no column holds %s',
      async (_what, sheet, message) => {
        await expect(importRows(sheet)).rejects.toThrow(message);

        expect(saved.size).toBe(0);
        expect(batchStatuses()).toEqual([
          BatchStatus.PROCESSING,
          BatchStatus.FAILED,
        ]);
        expect(announcedStatuses()).toEqual([BatchStatus.FAILED]);
      },
    );
  });
});
