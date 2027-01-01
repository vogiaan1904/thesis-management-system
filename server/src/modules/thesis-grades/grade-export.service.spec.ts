import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as ExcelJS from 'exceljs';
import PizZip from 'pizzip';
import { GradeExportService } from './grade-export.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';

/** Saves and reopens the workbook, so tests see what a user opens in Excel. */
async function reopen(workbook: ExcelJS.Workbook): Promise<ExcelJS.Workbook> {
  const copy = new ExcelJS.Workbook();
  await copy.xlsx.load(await workbook.xlsx.writeBuffer());
  return copy;
}

/** The cells, left to right, of the row that contains the given text. */
function rowWith(sheet: ExcelJS.Worksheet, text: string) {
  let found: ExcelJS.CellValue[] | undefined;
  sheet.eachRow((row) => {
    const values = (row.values as ExcelJS.CellValue[]).slice(1);
    if (values.includes(text)) found = values;
  });
  return found;
}

const docxText = (file: Buffer) =>
  new PizZip(file)
    .file('word/document.xml')
    .asText()
    .replace(/<[^>]+>/g, '');

const makeThesis = (overrides: Record<string, unknown> = {}) => ({
  id: 'thesis-1',
  thesisTitle: 'Smart Campus',
  studentName: 'Nguyen Van A',
  studentUserId: 'ITCSIU20001',
  student: { userId: 'ITCSIU20001', fullName: 'Nguyen Van A' },
  instructorId: 'supervisor-1',
  instructor: { id: 'supervisor-1', fullName: 'Dr. Supervisor' },
  extraInstructors: null,
  reviewer: {
    reviewerId: 'reviewer-1',
    reviewer: { id: 'reviewer-1', fullName: 'Dr. Reviewer' },
  },
  grades: [],
  ...overrides,
});

describe('GradeExportService', () => {
  let service: GradeExportService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    prisma = createMockPrismaService();
    const module = await Test.createTestingModule({
      providers: [
        GradeExportService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradeExportService);
  });

  describe('generatePhase1GradeSummary', () => {
    it('should list each thesis with its supervisors, reviewer, and grades', async () => {
      prisma.period.findUnique.mockResolvedValue({
        semester: 1,
        academicYear: '2025-2026',
      });
      prisma.thesis.findMany.mockResolvedValue([
        makeThesis({
          extraInstructors: [{ name: 'Dr. Second' }],
          grades: [
            { gradeType: 'REVIEWER', score: 72 },
            { gradeType: 'SUPERVISOR', score: 88 },
          ],
        }),
      ]);

      const workbook = await reopen(
        await service.generatePhase1GradeSummary('period-1'),
      );

      expect(rowWith(workbook.worksheets[0], 'Smart Campus')).toEqual([
        1,
        'Smart Campus',
        'ITCSIU20001',
        'Nguyen Van A',
        'Dr. Supervisor + Dr. Second',
        'Dr. Reviewer',
        88,
        72,
      ]);
    });

    it('should leave a grade blank until it is entered, but keep a real zero', async () => {
      prisma.period.findUnique.mockResolvedValue({
        semester: 1,
        academicYear: '2025-2026',
      });
      prisma.thesis.findMany.mockResolvedValue([
        makeThesis({ grades: [{ gradeType: 'REVIEWER', score: 0 }] }),
      ]);

      const workbook = await reopen(
        await service.generatePhase1GradeSummary('period-1'),
      );
      const row = rowWith(workbook.worksheets[0], 'Smart Campus');

      expect(row[6] ?? null).toBeNull();
      expect(row[7]).toBe(0);
    });

    it('should throw NotFoundException for an unknown period', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(
        service.generatePhase1GradeSummary('missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('generateCommitteeGradeSummary', () => {
    const mockCouncil = (grades: unknown[]) =>
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        period: { semester: 1, academicYear: '2025-2026' },
        members: [
          { userId: 'chair', role: 'CHAIR', user: { fullName: 'Chair' } },
          { userId: 'member', role: 'MEMBER', user: { fullName: 'Member' } },
          {
            userId: 'secretary',
            role: 'SECRETARY',
            user: { fullName: 'Secretary' },
          },
        ],
        theses: [{ thesis: makeThesis({ grades }) }],
      });

    it("should put each grade in its member's column", async () => {
      mockCouncil([
        { gradeType: 'COUNCIL', graderId: 'secretary', score: 65 },
        { gradeType: 'COUNCIL', graderId: 'chair', score: 75 },
        { gradeType: 'COUNCIL', graderId: 'member', score: 80 },
        { gradeType: 'REVIEWER', graderId: 'reviewer-1', score: 70 },
        { gradeType: 'SUPERVISOR', graderId: 'supervisor-1', score: 60 },
      ]);

      const workbook = await reopen(
        await service.generateCommitteeGradeSummary('council-1'),
      );
      const row = rowWith(workbook.worksheets[0], 'Smart Campus');
      // Columns I-M: supervisor, reviewer, then members in listed order
      expect(row.slice(8, 13)).toEqual([60, 70, 75, 80, 65]);
    });

    it('should average to one decimal, and only once all five grades are in', async () => {
      mockCouncil([]);

      const workbook = await reopen(
        await service.generateCommitteeGradeSummary('council-1'),
      );
      const row = rowWith(workbook.worksheets[0], 'Smart Campus');

      expect(row[13]).toMatchObject({
        formula: expect.stringMatching(
          /^IF\(COUNT\(I(\d+):M\1\)=5,ROUND\(AVERAGE\(I\1:M\1\),1\),""\)$/,
        ),
      });
    });

    it('should leave a grade blank until it is entered, but keep a real zero', async () => {
      mockCouncil([
        { gradeType: 'SUPERVISOR', graderId: 'supervisor-1', score: 60 },
        { gradeType: 'COUNCIL', graderId: 'member', score: 0 },
      ]);

      const workbook = await reopen(
        await service.generateCommitteeGradeSummary('council-1'),
      );
      const row = rowWith(workbook.worksheets[0], 'Smart Campus');

      expect(Array.from(row.slice(8, 13), (cell) => cell ?? null)).toEqual([
        60,
        null,
        null,
        0,
        null,
      ]);
    });
  });

  describe('generateMemberGradeSheet', () => {
    const makeCouncil = (theses: unknown[]) => ({
      members: [{ userId: 'member-1', user: { fullName: 'Dr. Member' } }],
      theses: theses.map((thesis) => ({ thesis })),
    });

    it("should fill in the member's score for each criterion", async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(
        makeCouncil([
          makeThesis({
            grades: [
              {
                criteria: [
                  { criterionIndex: 2, score: 8 },
                  { criterionIndex: 1, score: 13 },
                ],
              },
            ],
          }),
        ]),
      );

      const workbook = await reopen(
        await service.generateMemberGradeSheet('council-1', 'member-1'),
      );
      const sheet = workbook.getWorksheet('Nguyen Van A');

      expect(sheet.getCell('H9').value).toBe(13);
      expect(sheet.getCell('H10').value).toBe(8);
      expect(sheet.getCell('H16').value).toMatchObject({
        formula: 'SUM(H9:H15)',
      });
    });

    it('should give students who share a name their own sheet', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(
        makeCouncil([
          makeThesis(),
          makeThesis({
            thesisTitle: 'Traffic Forecast',
            student: { userId: 'ITITIU20002', fullName: 'Nguyen Van A' },
          }),
        ]),
      );

      const workbook = await reopen(
        await service.generateMemberGradeSheet('council-1', 'member-1'),
      );

      expect(
        workbook.worksheets.map((sheet) => sheet.getCell('D5').value),
      ).toEqual(['Smart Campus', 'Traffic Forecast']);
    });

    it('should refuse an instructor who is not on the committee', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(makeCouncil([]));

      await expect(
        service.generateMemberGradeSheet('council-1', 'outsider'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('grade forms', () => {
    const grades = [
      { score: 87, criteria: [{ criterionIndex: 1, score: 13 }] },
    ];

    it('should write the thesis and total grade into the supervisor form', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis({ grades }));

      const text = docxText(
        await service.generateSupervisorForm('thesis-1', 'supervisor-1'),
      );

      for (const value of ['Nguyen Van A', 'ITCSIU20001', 'Smart Campus']) {
        expect(text).toContain(value);
      }
      expect(text).toContain('87');
    });

    it('should write the thesis and total grade into the reviewer form', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis({ grades }));

      const text = docxText(
        await service.generateReviewerForm('thesis-1', 'reviewer-1'),
      );

      for (const value of ['Nguyen Van A', 'ITCSIU20001', 'Smart Campus']) {
        expect(text).toContain(value);
      }
      expect(text).toContain('87');
    });

    it("should refuse another instructor's supervisor form", async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());

      await expect(
        service.generateSupervisorForm('thesis-1', 'reviewer-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it("should refuse another instructor's reviewer form", async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());

      await expect(
        service.generateReviewerForm('thesis-1', 'supervisor-1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
