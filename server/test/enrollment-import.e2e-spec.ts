import * as request from 'supertest';
import * as XLSX from 'xlsx';
import { User, UserRole } from '@prisma/client';
import { startTestApp, TestApp } from './support/test-app';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function enrollmentFile(rows: (string | number)[][]): Buffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([['Student ID', 'Full name', 'Credits'], ...rows]),
    'Data',
  );
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

describe('EDUSoft import (e2e)', () => {
  let t: TestApp;
  let admin: User;
  let student: User;
  let periodId: string;
  let applicationId: string;

  beforeAll(async () => {
    t = await startTestApp();
    admin = await t.createUser({ role: UserRole.ADMIN });
    student = await t.createUser({
      userId: 'ITCSIU20001',
      fullName: 'Nguyen "Van" A',
    });
    const instructor = await t.createUser({ role: UserRole.INSTRUCTOR });

    await t.prisma.batchCreditRequirement.create({
      data: { batchYear: 2020, major: 'CS', totalRequiredCredits: 126 },
    });
    const period = await t.prisma.period.create({
      data: {
        code: 'SEM1-2526',
        name: 'Semester 1',
        academicYear: '2025-2026',
        status: 'VERIFICATION',
        autoTransition: false,
      },
    });
    periodId = period.id;
    const application = await t.prisma.preThesisApplication.create({
      data: {
        student: { connect: { id: student.id } },
        period: { connect: { id: periodId } },
        status: 'INSTRUCTOR_ACCEPTED',
        topic: {
          create: {
            topicCode: 'SEM1-2526-TEST-001',
            topicType: 'THESIS',
            title: '=HYPERLINK("http://example.test")',
            description: 'A topic',
            period: { connect: { id: periodId } },
            instructor: { connect: { id: instructor.id } },
          },
        },
      },
    });
    applicationId = application.id;
  });

  afterAll(() => t?.app.close());

  const get = (path: string) =>
    request(t.app.getHttpServer())
      .get(`/api${path}`)
      .set('Authorization', t.bearer(admin));

  async function importRows(rows: (string | number)[][]) {
    const { body } = await request(t.app.getHttpServer())
      .post('/api/course-enrollments/pre-thesis/upload')
      .set('Authorization', t.bearer(admin))
      .field('periodId', periodId)
      .attach('file', enrollmentFile(rows), {
        filename: 'enrollments.xlsx',
        contentType: XLSX_MIME,
      })
      .expect(201);

    for (let attempt = 0; attempt < 100; attempt++) {
      const batch = await t.prisma.enrollmentBatch.findUnique({
        where: { id: body.batchId },
      });
      if (['COMPLETED', 'FAILED'].includes(batch.status)) {
        return batch.status;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('The import did not finish within 10 seconds');
  }

  const application = () =>
    t.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: { preThesis: true },
    });

  it('should wait for credits, then verify the student once they arrive', async () => {
    expect(await importRows([['ITCSIU20001', 'Nguyen Van A', 'N/A']])).toBe(
      'COMPLETED',
    );
    expect(await application()).toMatchObject({
      status: 'PENDING_CREDIT_UPDATE',
      preThesis: null,
    });

    expect(await importRows([['ITCSIU20001', 'Nguyen Van A', 105]])).toBe(
      'COMPLETED',
    );
    expect(await application()).toMatchObject({
      status: 'VERIFIED',
      creditsVerified: 105,
      preThesis: { studentId: student.id, periodId },
    });
  });

  it('should list the imported enrollment', async () => {
    const { body } = await get(
      `/course-enrollments?periodId=${periodId}`,
    ).expect(200);

    expect(body.data).toEqual([
      expect.objectContaining({ studentId: 'ITCSIU20001', credits: 105 }),
    ]);
  });

  it('should export applications with quotes and formulas made safe', async () => {
    const { text } = await get(
      `/pre-thesis-applications/export?periodId=${periodId}`,
    ).expect(200);

    expect(text).toContain('"Nguyen ""Van"" A"');
    expect(text).toContain(`"'=HYPERLINK(""http://example.test"")"`);
  });

  it('should fall back to the default page size for an invalid limit', async () => {
    const { body } = await get('/verification-discrepancies?limit=abc').expect(
      200,
    );

    expect(body.meta.limit).toBe(10);
  });

  it('should answer 400 when a student submits the wrong file type', () =>
    request(t.app.getHttpServer())
      .post('/api/thesis/00000000-0000-4000-8000-000000000000/submit')
      .set('Authorization', t.bearer(student))
      .attach('file', Buffer.from('x'), {
        filename: 'malware.exe',
        contentType: 'application/pdf',
      })
      .expect(400));
});
