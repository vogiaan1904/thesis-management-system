import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GradeType, SuggestionDraftType } from '@prisma/client';
import Docxtemplater from 'docxtemplater';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import PizZip from 'pizzip';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { GRADING_CRITERIA } from './grading-criteria.constants';

@Injectable()
export class GradeExportService {
  private supervisorTemplate: Buffer;
  private reviewerTemplate: Buffer;

  constructor(private prisma: PrismaService) {
    this.loadTemplates();
  }

  private loadTemplates() {
    const templatesDir = path.join(process.cwd(), 'templates', 'export');
    this.supervisorTemplate = fs.readFileSync(
      path.join(templatesDir, 'supervisor-grade.docx'),
    );
    this.reviewerTemplate = fs.readFileSync(
      path.join(templatesDir, 'reviewer-grade.docx'),
    );
  }

  // ─── 1. Phase 1 Grade Summary (Admin) ────────────────────────────────

  async generatePhase1GradeSummary(
    periodId: string,
  ): Promise<ExcelJS.Workbook> {
    const period = await this.prisma.period.findUnique({
      where: { id: periodId },
    });
    if (!period) throw new NotFoundException('Period not found');

    const theses = await this.prisma.thesis.findMany({
      where: { periodId },
      include: {
        instructor: { select: { fullName: true } },
        student: { select: { userId: true, fullName: true } },
        reviewer: {
          include: { reviewer: { select: { fullName: true } } },
        },
        grades: {
          where: {
            gradeType: { in: [GradeType.SUPERVISOR, GradeType.REVIEWER] },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('DS Sinh viên');

    // Column widths matching template
    ws.columns = [
      { width: 5 }, // A: STT
      { width: 45 }, // B: Tên đề tài
      { width: 15 }, // C: Mã số SV
      { width: 22 }, // D: Tên SV
      { width: 22 }, // E: GVHD
      { width: 22 }, // F: GVPB
      { width: 16 }, // G: Điểm Hướng dẫn
      { width: 16 }, // H: Điểm Phản biện
    ];

    // Row 1: empty
    ws.addRow([]);

    // Row 2: merged title
    const semesterText = period.semester ?? '';
    const academicYear = period.academicYear ?? '';
    const titleText =
      `DANH SÁCH SINH VIÊN\n` +
      `Đăng ký thực hiện Luận văn tốt nghiệp Khoa Công nghệ Thông tin - ngành Khoa học Máy tính, Công nghệ Thông tin, Khoa học Dữ liệu\n` +
      `Học kỳ ${semesterText} năm học ${academicYear}`;
    const titleRow = ws.addRow([titleText]);
    ws.mergeCells('A2:H2');
    titleRow.getCell(1).alignment = {
      wrapText: true,
      horizontal: 'center',
      vertical: 'middle',
    };
    titleRow.getCell(1).font = { bold: true, size: 12 };
    titleRow.height = 60;

    // Row 3: empty
    ws.addRow([]);

    // Row 4: headers
    const headers = [
      'STT',
      'Tên đề tài',
      'Mã số SV',
      'Tên SV',
      'GVHD',
      'GVPB',
      'Điểm Hướng dẫn',
      'Điểm Phản biện',
    ];
    const headerRow = ws.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, size: 11 };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    // Data rows
    theses.forEach((thesis, index) => {
      const supervisorGrade = thesis.grades.find(
        (g) => g.gradeType === GradeType.SUPERVISOR,
      );
      const reviewerGrade = thesis.grades.find(
        (g) => g.gradeType === GradeType.REVIEWER,
      );

      // Build supervisor name (may have extra instructors stored as JSON)
      let supervisorName = thesis.instructor?.fullName ?? '';
      const extras = thesis.extraInstructors as Array<{ name?: string }> | null;
      if (Array.isArray(extras) && extras.length > 0) {
        const extraNames = extras
          .map((e) => e.name)
          .filter(Boolean)
          .join(' + ');
        if (extraNames) {
          supervisorName += ' + ' + extraNames;
        }
      }

      const reviewerName = thesis.reviewer?.reviewer?.fullName ?? '';

      const dataRow = ws.addRow([
        index + 1,
        thesis.thesisTitle,
        thesis.student?.userId ?? thesis.studentUserId ?? '',
        thesis.studentName ?? thesis.student?.fullName ?? '',
        supervisorName,
        reviewerName,
        // Blank, not 0, so a missing grade cannot be read as a real zero
        supervisorGrade?.score ?? null,
        reviewerGrade?.score ?? null,
      ]);

      dataRow.eachCell({ includeEmpty: true }, (cell) => {
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
        cell.alignment = { vertical: 'middle', wrapText: true };
      });
      // Center-align STT and grade columns
      dataRow.getCell(1).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
      dataRow.getCell(7).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
      dataRow.getCell(8).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
    });

    return workbook;
  }

  // ─── 2. Supervisor Grade Form (DOCX) ─────────────────────────────────

  async generateSupervisorForm(
    thesisId: string,
    instructorId: string,
  ): Promise<Buffer> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        instructor: { select: { id: true, fullName: true } },
        student: { select: { userId: true, fullName: true } },
        grades: {
          where: { gradeType: GradeType.SUPERVISOR, graderId: instructorId },
          include: { criteria: { orderBy: { criterionIndex: 'asc' } } },
        },
      },
    });
    if (!thesis) throw new NotFoundException('Thesis not found');
    if (thesis.instructorId !== instructorId) {
      throw new ForbiddenException('You are not the supervisor of this thesis');
    }

    const grade = thesis.grades[0];
    const criteriaScores = grade?.criteria ?? [];
    const templateData: Record<string, string> = {
      'student-full-name': thesis.studentName ?? thesis.student?.fullName ?? '',
      'student-id': thesis.student?.userId ?? thesis.studentUserId ?? '',
      'thesis-title': thesis.thesisTitle,
      'supervisor-name': thesis.instructor?.fullName ?? '',
      'criteria-1-grade': '',
      'criteria-2-grade': '',
      'criteria-3-grade': '',
      'criteria-4-grade': '',
      'criteria-5-grade': '',
      'criteria-6-grade': '',
      'criteria-7-grade': '',
      'total-grade': grade ? String(grade.score) : '',
    };

    for (const cs of criteriaScores) {
      templateData[`criteria-${cs.criterionIndex}-grade`] = String(cs.score);
    }

    return this.renderDocx(this.supervisorTemplate, templateData);
  }

  // ─── 3. Reviewer Grade Form (DOCX) ───────────────────────────────────

  async generateReviewerForm(
    thesisId: string,
    instructorId: string,
  ): Promise<Buffer> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        student: { select: { userId: true, fullName: true } },
        reviewer: {
          include: { reviewer: { select: { id: true, fullName: true } } },
        },
        grades: {
          where: { gradeType: GradeType.REVIEWER, graderId: instructorId },
          include: { criteria: { orderBy: { criterionIndex: 'asc' } } },
        },
      },
    });
    if (!thesis) throw new NotFoundException('Thesis not found');
    if (thesis.reviewer?.reviewerId !== instructorId) {
      throw new ForbiddenException('You are not the reviewer of this thesis');
    }

    const grade = thesis.grades[0];
    const criteriaScores = grade?.criteria ?? [];
    const templateData: Record<string, string> = {
      'student-full-name': thesis.studentName ?? thesis.student?.fullName ?? '',
      'student-id': thesis.student?.userId ?? thesis.studentUserId ?? '',
      'thesis-title': thesis.thesisTitle,
      'reviewer-name': thesis.reviewer?.reviewer?.fullName ?? '',
      'criteria-1-grade': '',
      'criteria-2-grade': '',
      'criteria-3-grade': '',
      'criteria-4-grade': '',
      'criteria-5-grade': '',
      'criteria-6-grade': '',
      'criteria-7-grade': '',
      'total-grade': grade ? String(grade.score) : '',
    };

    for (const cs of criteriaScores) {
      templateData[`criteria-${cs.criterionIndex}-grade`] = String(cs.score);
    }

    return this.renderDocx(this.reviewerTemplate, templateData);
  }

  // ─── 4. Committee Grade Summary (Admin XLSX) ─────────────────────────

  async generateCommitteeGradeSummary(
    councilId: string,
  ): Promise<ExcelJS.Workbook> {
    const council = await this.prisma.defenseCouncil.findUnique({
      where: { id: councilId },
      include: {
        period: true,
        members: {
          include: {
            user: { select: { fullName: true, academicTitle: true } },
          },
          orderBy: { role: 'asc' }, // CHAIR first, then MEMBER, then SECRETARY
        },
        theses: {
          include: {
            thesis: {
              include: {
                instructor: { select: { fullName: true } },
                student: { select: { userId: true, fullName: true } },
                reviewer: {
                  include: { reviewer: { select: { fullName: true } } },
                },
                grades: true,
              },
            },
          },
        },
      },
    });
    if (!council) throw new NotFoundException('Defense council not found');

    const period = council.period;
    const members = council.members;
    // Separate members by role for display order
    const chair = members.find((m) => m.role === 'CHAIR');
    const secretary = members.find((m) => m.role === 'SECRETARY');
    const regularMembers = members.filter((m) => m.role === 'MEMBER');
    // Council members who grade (all members)
    const gradingMembers = members;

    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('Sheet1');

    const uvCount = gradingMembers.length;
    // Total columns: A(TT) B(MSSV) C-D(Name) E-F(Title) G(GVHD) H(GVPB)
    // I(HD) J(PB) K..K+uvCount-1(UV1..UVn) N_col(Average)
    const gradeStartCol = 9; // column I = supervisor grade
    const pbCol = gradeStartCol + 1; // J = reviewer grade
    const uvStartCol = pbCol + 1; // K = first UV
    const avgCol = uvStartCol + uvCount; // after all UVs
    const totalCols = avgCol;

    // Set column widths
    const colWidths = [5, 15, 20, 5, 40, 5, 22, 22];
    for (let i = 0; i < uvCount; i++) colWidths.push(10);
    colWidths.push(10); // average col
    // pad remaining
    while (colWidths.length < totalCols) colWidths.push(10);
    ws.columns = colWidths.map((w) => ({ width: w }));

    // ── Row 1: University header ──
    const r1 = ws.addRow([]);
    r1.getCell(1).value =
      'ĐẠI HỌC QUỐC GIA TP.HỒ CHÍ MINH\nTRƯỜNG ĐẠI HỌC QUỐC TẾ';
    r1.getCell(1).font = { bold: true, size: 11 };
    r1.getCell(1).alignment = {
      wrapText: true,
      horizontal: 'center',
      vertical: 'middle',
    };
    ws.mergeCells(1, 1, 1, 5); // A1:E1
    r1.getCell(6).value =
      'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc';
    r1.getCell(6).font = { bold: true, size: 11 };
    r1.getCell(6).alignment = {
      wrapText: true,
      horizontal: 'center',
      vertical: 'middle',
    };
    ws.mergeCells(1, 6, 1, totalCols);
    r1.height = 35;

    // Row 2: empty
    ws.addRow([]);

    // Row 3: title
    const r3 = ws.addRow([]);
    r3.getCell(1).value = 'KẾT QUẢ TỔNG HỢP ĐIỂM';
    r3.getCell(1).font = { bold: true, size: 14 };
    r3.getCell(1).alignment = { horizontal: 'center' };
    ws.mergeCells(3, 1, 3, totalCols);

    // Row 4: subtitle
    const r4 = ws.addRow([]);
    r4.getCell(1).value = 'Đánh giá luận văn tốt nghiệp';
    r4.getCell(1).font = { bold: true, size: 12 };
    r4.getCell(1).alignment = { horizontal: 'center' };
    ws.mergeCells(4, 1, 4, totalCols);

    // Row 5: semester info
    const r5 = ws.addRow([]);
    r5.getCell(1).value =
      `Khoa CNTT - Học kỳ ${period.semester ?? ''} năm học ${period.academicYear ?? ''}`;
    r5.getCell(1).font = { italic: true, size: 11 };
    r5.getCell(1).alignment = { horizontal: 'center' };
    ws.mergeCells(5, 1, 5, totalCols);

    // Row 6: Committee composition header
    const r6 = ws.addRow([]);
    r6.getCell(1).value = 'Thành phần hội đồng';
    r6.getCell(1).font = { bold: true, size: 11 };
    ws.mergeCells(6, 1, 6, 4);

    // Row 7: Committee member table header
    const r7 = ws.addRow(['TT', 'Họ tên', 'Học hàm, học vị', 'Nhiệm vụ']);
    r7.eachCell((cell) => {
      cell.font = { bold: true, size: 10 };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Rows 8-10: committee members
    let memberIndex = 1;
    const addMemberRow = (
      member: (typeof members)[number] | undefined,
      roleLabel: string,
    ) => {
      const row = ws.addRow([
        memberIndex++,
        member?.user?.fullName ?? '',
        member?.user?.academicTitle ?? '',
        roleLabel,
      ]);
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
        cell.alignment = { vertical: 'middle' };
      });
    };

    addMemberRow(chair, 'Chủ tịch Hội đồng');
    for (const m of regularMembers) {
      addMemberRow(m, 'Ủy viên');
    }
    addMemberRow(secretary, 'Ủy viên Thư ký');

    // Empty row
    ws.addRow([]);

    // ── Grade table headers (2 rows) ──
    const headerRow1Vals: (string | null)[] = [
      'TT',
      'MSSV',
      'Họ tên',
      null,
      'Tên đề tài',
      null,
      'GVHD',
      'GVPB',
      'Điểm', // merged across HD, PB, UV columns
    ];
    // Pad for UV columns and average
    for (let i = 1; i < uvCount; i++) headerRow1Vals.push(null);
    headerRow1Vals.push(null); // PB is under Điểm too
    headerRow1Vals.push('Điểm TB');

    const gradeHeaderRow1 = ws.addRow([]);
    const currentRow1Num = gradeHeaderRow1.number;

    // Set values
    gradeHeaderRow1.getCell(1).value = 'TT';
    gradeHeaderRow1.getCell(2).value = 'MSSV';
    gradeHeaderRow1.getCell(3).value = 'Họ tên';
    gradeHeaderRow1.getCell(5).value = 'Tên đề tài';
    gradeHeaderRow1.getCell(7).value = 'GVHD';
    gradeHeaderRow1.getCell(8).value = 'GVPB';
    gradeHeaderRow1.getCell(gradeStartCol).value = 'Điểm';
    gradeHeaderRow1.getCell(avgCol).value = 'Điểm TB';

    // Merge header cells across two rows where needed
    const headerRow2 = ws.addRow([]);
    const currentRow2Num = headerRow2.number;

    // Merge vertical spans: TT, MSSV, Name, Title, GVHD, GVPB, Average
    ws.mergeCells(currentRow1Num, 1, currentRow2Num, 1); // TT
    ws.mergeCells(currentRow1Num, 2, currentRow2Num, 2); // MSSV
    ws.mergeCells(currentRow1Num, 3, currentRow2Num, 4); // Họ tên (C-D)
    ws.mergeCells(currentRow1Num, 5, currentRow2Num, 6); // Tên đề tài (E-F)
    ws.mergeCells(currentRow1Num, 7, currentRow2Num, 7); // GVHD
    ws.mergeCells(currentRow1Num, 8, currentRow2Num, 8); // GVPB

    // Merge "Điểm" across HD + PB + all UV columns
    const gradeEndCol = uvStartCol + uvCount - 1;
    ws.mergeCells(currentRow1Num, gradeStartCol, currentRow1Num, gradeEndCol);

    // Merge "Điểm TB" vertically
    ws.mergeCells(currentRow1Num, avgCol, currentRow2Num, avgCol);

    // Row 2 sub-headers: HD, PB, UV1, UV2, ...
    headerRow2.getCell(gradeStartCol).value = 'HD';
    headerRow2.getCell(pbCol).value = 'PB';
    gradingMembers.forEach((member, idx) => {
      headerRow2.getCell(uvStartCol + idx).value = `UV${idx + 1}`;
    });

    // Style header rows
    [gradeHeaderRow1, headerRow2].forEach((row) => {
      for (let col = 1; col <= totalCols; col++) {
        const cell = row.getCell(col);
        cell.font = { bold: true, size: 10 };
        cell.alignment = {
          horizontal: 'center',
          vertical: 'middle',
          wrapText: true,
        };
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
      }
    });

    // ── Data rows ──
    council.theses.forEach((ct, index) => {
      const thesis = ct.thesis;
      const supervisorGrade = thesis.grades.find(
        (g) => g.gradeType === GradeType.SUPERVISOR,
      );
      const reviewerGrade = thesis.grades.find(
        (g) => g.gradeType === GradeType.REVIEWER,
      );

      let supervisorName = thesis.instructor?.fullName ?? '';
      const extras = thesis.extraInstructors as Array<{ name?: string }> | null;
      if (extras && Array.isArray(extras) && extras.length > 0) {
        const extraNames = extras
          .map((e) => e.name)
          .filter(Boolean)
          .join(' + ');
        if (extraNames) supervisorName += ' + ' + extraNames;
      }

      const dataRow = ws.addRow([]);
      const rowNum = dataRow.number;
      dataRow.getCell(1).value = index + 1;
      dataRow.getCell(2).value =
        thesis.student?.userId ?? thesis.studentUserId ?? '';
      dataRow.getCell(3).value =
        thesis.studentName ?? thesis.student?.fullName ?? '';
      // Merge C-D for name, E-F for title
      ws.mergeCells(rowNum, 3, rowNum, 4);
      dataRow.getCell(5).value = thesis.thesisTitle;
      ws.mergeCells(rowNum, 5, rowNum, 6);
      dataRow.getCell(7).value = supervisorName;
      dataRow.getCell(8).value = thesis.reviewer?.reviewer?.fullName ?? '';

      // Grades not entered yet stay blank, so they cannot be read as real zeros
      dataRow.getCell(gradeStartCol).value = supervisorGrade?.score ?? null;
      dataRow.getCell(pbCol).value = reviewerGrade?.score ?? null;

      // One grade per council member
      gradingMembers.forEach((member, idx) => {
        const uvGrade = thesis.grades.find(
          (g) =>
            g.gradeType === GradeType.COUNCIL && g.graderId === member.userId,
        );
        dataRow.getCell(uvStartCol + idx).value = uvGrade?.score ?? null;
      });

      // Average to one decimal like the website, and only once every grade is in
      const startColLetter = this.colLetter(gradeStartCol);
      const endColLetter = this.colLetter(uvStartCol + uvCount - 1);
      const gradeRange = `${startColLetter}${rowNum}:${endColLetter}${rowNum}`;
      dataRow.getCell(avgCol).value = {
        formula: `IF(COUNT(${gradeRange})=${uvCount + 2},ROUND(AVERAGE(${gradeRange}),1),"")`,
      } as ExcelJS.CellFormulaValue;

      // Style data cells
      for (let col = 1; col <= totalCols; col++) {
        const cell = dataRow.getCell(col);
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
        cell.alignment = { vertical: 'middle', wrapText: true };
      }
      // Center-align numeric columns
      dataRow.getCell(1).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
      for (let col = gradeStartCol; col <= avgCol; col++) {
        dataRow.getCell(col).alignment = {
          horizontal: 'center',
          vertical: 'middle',
        };
      }
    });

    // Signature area
    ws.addRow([]);
    ws.addRow([]);
    const signRow = ws.addRow([]);
    // Place "Trưởng khoa" near the right side
    const signCol = Math.max(avgCol - 1, 10);
    signRow.getCell(signCol).value = 'Trưởng khoa';
    signRow.getCell(signCol).font = { bold: true, size: 11 };
    signRow.getCell(signCol).alignment = { horizontal: 'center' };

    return workbook;
  }

  // ─── 5. Committee Member Grade Sheet (Instructor XLSX) ───────────────

  async generateMemberGradeSheet(
    councilId: string,
    memberId: string,
  ): Promise<ExcelJS.Workbook> {
    const council = await this.prisma.defenseCouncil.findUnique({
      where: { id: councilId },
      include: {
        members: {
          include: { user: { select: { fullName: true } } },
        },
        theses: {
          include: {
            thesis: {
              include: {
                student: { select: { userId: true, fullName: true } },
                grades: {
                  where: {
                    gradeType: GradeType.COUNCIL,
                    graderId: memberId,
                  },
                  include: { criteria: true },
                },
              },
            },
          },
        },
      },
    });
    if (!council) throw new NotFoundException('Defense council not found');

    const isMember = council.members.some((m) => m.userId === memberId);
    if (!isMember) {
      throw new ForbiddenException(
        'You are not a member of this defense council',
      );
    }

    const member = council.members.find((m) => m.userId === memberId);
    const memberName = member?.user?.fullName ?? '';

    const workbook = new ExcelJS.Workbook();

    for (const ct of council.theses) {
      const thesis = ct.thesis;
      const studentName =
        thesis.studentName ?? thesis.student?.fullName ?? 'Unknown';
      const studentId = thesis.student?.userId ?? thesis.studentUserId ?? '';
      // Excel limits sheet names to 31 chars and requires them to be unique, so
      // students who share a name also get their ID
      let sheetName = studentName.substring(0, 31);
      if (workbook.getWorksheet(sheetName)) {
        sheetName = `${studentName.substring(0, 30 - studentId.length)} ${studentId}`;
      }

      const ws = workbook.addWorksheet(sheetName);

      // Column widths matching template
      ws.columns = [
        { width: 3 }, // A
        { width: 8 }, // B: No.
        { width: 12 }, // C: Criteria start
        { width: 12 }, // D
        { width: 12 }, // E
        { width: 12 }, // F
        { width: 16 }, // G: Maximum grade
        { width: 16 }, // H: Reviewer's grade
      ];

      // Row 1: empty
      ws.addRow([]);

      // Row 2: EVALUATION FORM
      const r2 = ws.addRow([]);
      r2.getCell(2).value = 'EVALUATION FORM';
      r2.getCell(2).font = { bold: true, size: 14 };
      r2.getCell(2).alignment = { horizontal: 'center' };
      ws.mergeCells(2, 2, 2, 8);

      // Row 3: For Examiner
      const r3 = ws.addRow([]);
      r3.getCell(2).value = 'For Examiner of the Scientific Committee';
      r3.getCell(2).font = { italic: true, size: 11 };
      r3.getCell(2).alignment = { horizontal: 'center' };
      ws.mergeCells(3, 2, 3, 8);

      // Row 4: Student name + ID
      const r4 = ws.addRow([]);
      r4.getCell(2).value = 'Student name:';
      r4.getCell(2).font = { bold: true, size: 10 };
      r4.getCell(4).value = studentName;
      r4.getCell(6).value = 'ID:';
      r4.getCell(6).font = { bold: true, size: 10 };
      r4.getCell(7).value = studentId;

      // Row 5: Thesis title
      const r5 = ws.addRow([]);
      r5.getCell(2).value = 'Thesis title:';
      r5.getCell(2).font = { bold: true, size: 10 };
      r5.getCell(4).value = thesis.thesisTitle;
      ws.mergeCells(5, 4, 5, 8);

      // Rows 6-7: empty
      ws.addRow([]);
      ws.addRow([]);

      // Row 8: Table header
      const headerRow = ws.addRow([]);
      headerRow.getCell(2).value = 'No.';
      headerRow.getCell(3).value = 'Criteria';
      headerRow.getCell(7).value = 'Maximum grade';
      headerRow.getCell(8).value = "Reviewer's grade";
      ws.mergeCells(8, 3, 8, 6); // Criteria spans C-F
      for (let col = 2; col <= 8; col++) {
        const cell = headerRow.getCell(col);
        cell.font = { bold: true, size: 10 };
        cell.alignment = {
          horizontal: 'center',
          vertical: 'middle',
          wrapText: true,
        };
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
      }

      // Rows 9-15: Criteria
      const grade = thesis.grades[0];
      const criteriaScores = grade?.criteria ?? [];

      GRADING_CRITERIA.forEach((criterion) => {
        const criteriaRow = ws.addRow([]);
        const rowNum = criteriaRow.number;
        criteriaRow.getCell(2).value = criterion.index;
        criteriaRow.getCell(3).value = criterion.description;
        ws.mergeCells(rowNum, 3, rowNum, 6); // Criteria text spans C-F
        criteriaRow.getCell(7).value = criterion.maxScore;
        const score = criteriaScores.find(
          (cs) => cs.criterionIndex === criterion.index,
        );
        criteriaRow.getCell(8).value = score?.score ?? '';

        for (let col = 2; col <= 8; col++) {
          const cell = criteriaRow.getCell(col);
          cell.alignment = { vertical: 'middle', wrapText: true };
          cell.border = {
            top: { style: 'thin' },
            bottom: { style: 'thin' },
            left: { style: 'thin' },
            right: { style: 'thin' },
          };
        }
        criteriaRow.getCell(2).alignment = {
          horizontal: 'center',
          vertical: 'middle',
        };
        criteriaRow.getCell(7).alignment = {
          horizontal: 'center',
          vertical: 'middle',
        };
        criteriaRow.getCell(8).alignment = {
          horizontal: 'center',
          vertical: 'middle',
        };
      });

      // Row 16: Total
      const totalRow = ws.addRow([]);
      const totalRowNum = totalRow.number;
      totalRow.getCell(2).value = 'Total';
      totalRow.getCell(2).font = { bold: true };
      ws.mergeCells(totalRowNum, 2, totalRowNum, 6);
      totalRow.getCell(7).value = 100;
      totalRow.getCell(8).value = {
        formula: `SUM(H9:H15)`,
      } as ExcelJS.CellFormulaValue;
      for (let col = 2; col <= 8; col++) {
        const cell = totalRow.getCell(col);
        cell.font = { bold: true, size: 10 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
      }

      // Row 17: empty
      ws.addRow([]);

      // Row 18: Comments header
      const commentsRow = ws.addRow([]);
      commentsRow.getCell(2).value =
        'Comments & Recommendations for improvement/ correction';
      commentsRow.getCell(2).font = { bold: true, size: 10 };
      ws.mergeCells(commentsRow.number, 2, commentsRow.number, 8);

      // Empty rows for comments
      for (let i = 0; i < 8; i++) ws.addRow([]);

      // Member name
      const nameRow = ws.addRow([]);
      nameRow.getCell(2).value = memberName;
      nameRow.getCell(2).font = { bold: true, size: 11 };

      // "Name and Signature" label
      const sigLabelRow = ws.addRow([]);
      sigLabelRow.getCell(2).value = 'Name and Signature';
      sigLabelRow.getCell(2).font = { italic: true, size: 10 };

      // Empty rows
      ws.addRow([]);
      ws.addRow([]);

      // Date
      const dateRow = ws.addRow([]);
      dateRow.getCell(2).value = 'Date';
      dateRow.getCell(2).font = { italic: true, size: 10 };
    }

    return workbook;
  }

  // ─── 6. Reviewer Assignment Summary (Applied — Admin XLSX) ───────────

  async generateReviewerAssignmentSummary(
    periodId: string,
  ): Promise<ExcelJS.Workbook> {
    const period = await this.prisma.period.findUnique({
      where: { id: periodId },
    });
    if (!period) throw new NotFoundException('Period not found');

    const theses = await this.prisma.thesis.findMany({
      where: {
        periodId,
        reviewer: { isNot: null },
      },
      include: {
        instructor: { select: { fullName: true } },
        student: { select: { userId: true, fullName: true } },
        reviewer: {
          include: { reviewer: { select: { fullName: true } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return this.buildReviewerListWorkbook(
      period,
      theses.map((thesis, index) => {
        let supervisorName = thesis.instructor?.fullName ?? '';
        const extras = thesis.extraInstructors as Array<{
          name?: string;
        }> | null;
        if (Array.isArray(extras) && extras.length > 0) {
          const extraNames = extras
            .map((e) => e.name)
            .filter(Boolean)
            .join(' + ');
          if (extraNames) supervisorName += ' + ' + extraNames;
        }

        return {
          index: index + 1,
          thesisTitle: thesis.thesisTitle,
          studentUserId: thesis.student?.userId ?? thesis.studentUserId ?? '',
          studentName: thesis.studentName ?? thesis.student?.fullName ?? '',
          supervisorName,
          reviewerName: thesis.reviewer?.reviewer?.fullName ?? '',
        };
      }),
    );
  }

  // ─── 7. Reviewer Plan Export (Draft — Admin XLSX) ───────────────────

  async generateReviewerPlanExport(
    periodId: string,
  ): Promise<ExcelJS.Workbook> {
    const period = await this.prisma.period.findUnique({
      where: { id: periodId },
    });
    if (!period) throw new NotFoundException('Period not found');

    const draft = await this.prisma.suggestionDraft.findUnique({
      where: {
        periodId_type: {
          periodId,
          type: SuggestionDraftType.REVIEWER_PLAN,
        },
      },
    });
    if (!draft)
      throw new NotFoundException(
        'No reviewer plan draft found for this period',
      );

    // Draft is stored in slim format: { assignments: { thesisId, reviewerId }[] }
    const storedData = draft.data as {
      assignments: { thesisId: string; reviewerId: string }[];
    };
    const assignments = storedData.assignments ?? [];

    if (assignments.length === 0) {
      return this.buildReviewerListWorkbook(period, []);
    }

    const thesisIds = assignments.map((a) => a.thesisId);
    const reviewerIds = [...new Set(assignments.map((a) => a.reviewerId))];

    // Hydrate thesis and reviewer data from DB
    const [theses, reviewers] = await Promise.all([
      this.prisma.thesis.findMany({
        where: { id: { in: thesisIds } },
        select: {
          id: true,
          thesisTitle: true,
          studentName: true,
          studentUserId: true,
          student: { select: { userId: true } },
          instructor: { select: { fullName: true } },
        },
      }),
      this.prisma.user.findMany({
        where: { id: { in: reviewerIds } },
        select: { id: true, fullName: true, academicTitle: true },
      }),
    ]);

    const thesisMap = new Map(theses.map((t) => [t.id, t]));
    const reviewerMap = new Map(reviewers.map((r) => [r.id, r]));

    // Group by reviewer to build rows
    const reviewerThesesMap = new Map<string, string[]>();
    for (const assignment of assignments) {
      if (!reviewerThesesMap.has(assignment.reviewerId)) {
        reviewerThesesMap.set(assignment.reviewerId, []);
      }
      reviewerThesesMap.get(assignment.reviewerId)!.push(assignment.thesisId);
    }

    let rowIndex = 0;
    const rows = [...reviewerThesesMap.entries()].flatMap(
      ([reviewerId, groupThesisIds]) => {
        const reviewer = reviewerMap.get(reviewerId);
        const reviewerName = reviewer
          ? reviewer.academicTitle
            ? `${reviewer.academicTitle} ${reviewer.fullName}`
            : reviewer.fullName
          : '';

        return groupThesisIds.map((thesisId) => {
          const thesis = thesisMap.get(thesisId);
          return {
            index: ++rowIndex,
            thesisTitle: thesis?.thesisTitle ?? '',
            studentUserId:
              thesis?.student?.userId ?? thesis?.studentUserId ?? '',
            studentName: thesis?.studentName ?? '',
            supervisorName: thesis?.instructor?.fullName ?? '',
            reviewerName,
          };
        });
      },
    );

    return this.buildReviewerListWorkbook(period, rows);
  }

  // ─── Shared: Build reviewer list Excel workbook ─────────────────────

  private buildReviewerListWorkbook(
    period: { semester: number | null; academicYear: string | null },
    rows: Array<{
      index: number;
      thesisTitle: string | null;
      studentUserId: string;
      studentName: string;
      supervisorName: string;
      reviewerName: string;
    }>,
  ): ExcelJS.Workbook {
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet('Reviewer Assignments');

    ws.columns = [
      { width: 5 }, // A: No.
      { width: 45 }, // B: Thesis Title
      { width: 15 }, // C: Student ID
      { width: 22 }, // D: Student Name
      { width: 22 }, // E: Supervisor
      { width: 22 }, // F: Reviewer
    ];

    // Row 1: empty
    ws.addRow([]);

    // Row 2: merged title
    const semesterText = period.semester ?? '';
    const academicYear = period.academicYear ?? '';
    const titleText =
      `REVIEWER ASSIGNMENT LIST\n` +
      `Department of Computer Science & Engineering — HCMIU\n` +
      `Semester ${semesterText}, Academic Year ${academicYear}`;
    const titleRow = ws.addRow([titleText]);
    ws.mergeCells('A2:F2');
    titleRow.getCell(1).alignment = {
      wrapText: true,
      horizontal: 'center',
      vertical: 'middle',
    };
    titleRow.getCell(1).font = { bold: true, size: 12 };
    titleRow.height = 50;

    // Row 3: empty
    ws.addRow([]);

    // Row 4: headers
    const headers = [
      'No.',
      'Thesis Title',
      'Student ID',
      'Student Name',
      'Supervisor',
      'Reviewer',
    ];
    const headerRow = ws.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, size: 11 };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin' },
        bottom: { style: 'thin' },
        left: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    // Data rows
    rows.forEach((row) => {
      const dataRow = ws.addRow([
        row.index,
        row.thesisTitle,
        row.studentUserId,
        row.studentName,
        row.supervisorName,
        row.reviewerName,
      ]);

      dataRow.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' },
        };
        cell.alignment = { vertical: 'middle', wrapText: true };
      });
      // Center-align No. column
      dataRow.getCell(1).alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
    });

    return workbook;
  }

  // ─── Helpers ──────────────────────────────────────────────────────────

  private renderDocx(template: Buffer, data: Record<string, string>): Buffer {
    const zip = new PizZip(template);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });
    doc.render(data);
    return doc.getZip().generate({ type: 'nodebuffer' });
  }

  private colLetter(colNum: number): string {
    let letter = '';
    let num = colNum;
    while (num > 0) {
      const mod = (num - 1) % 26;
      letter = String.fromCharCode(65 + mod) + letter;
      num = Math.floor((num - 1) / 26);
    }
    return letter;
  }
}
