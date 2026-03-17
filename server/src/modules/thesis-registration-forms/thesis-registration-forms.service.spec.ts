/* eslint-disable @typescript-eslint/no-unused-vars */
jest.mock('minio', () => ({
  Client: jest.fn().mockImplementation(() => ({})),
}));

jest.mock('fs', () => {
  const actual = jest.requireActual('fs');
  return {
    ...actual,
    readFileSync: jest.fn().mockReturnValue(Buffer.from('mock-template')),
  };
});

jest.mock('pizzip', () => {
  const MockPizZip = jest.fn().mockImplementation(() => ({
    generate: jest.fn().mockReturnValue(Buffer.from('mock-docx')),
  }));
  return { __esModule: true, default: MockPizZip };
});

jest.mock('docxtemplater', () => {
  const MockDocxtemplater = jest.fn().mockImplementation(() => ({
    render: jest.fn(),
    getZip: jest.fn().mockReturnValue({
      generate: jest.fn().mockReturnValue(Buffer.from('mock-docx-output')),
    }),
  }));
  return { __esModule: true, default: MockDocxtemplater };
});

jest.mock('docxtemplater-image-module-free', () => {
  return jest.fn().mockImplementation(() => ({}));
});

import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisTopicRegistrationFormsService } from './thesis-registration-forms.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { MinioService } from '../../infra/minio/minio.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

// ---------- helpers ----------

function createMockMinioService() {
  return {
    uploadFile: jest.fn().mockResolvedValue(undefined),
    downloadFile: jest.fn().mockResolvedValue(Buffer.from('sig-bytes')),
    deleteFile: jest.fn().mockResolvedValue(undefined),
    BUCKETS: {
      THESIS_REGISTRATION_FORMS: 'thesis-registration-forms',
    },
  };
}

function createMockEventEmitter() {
  return { emit: jest.fn() };
}

function makeMockFile(mimetype = 'image/png'): Express.Multer.File {
  return {
    buffer: Buffer.from('fake-png'),
    mimetype,
    originalname: 'signature.png',
    fieldname: 'file',
    encoding: '7bit',
    size: 1024,
    stream: null as any,
    destination: '',
    filename: '',
    path: '',
  };
}

const THESIS_ID = 'thesis-uuid-1';
const STUDENT1_ID = 'student1-uuid';
const STUDENT2_ID = 'student2-uuid';
const INSTRUCTOR_ID = 'instructor-uuid';

function makeThesis(overrides: Record<string, any> = {}) {
  return {
    id: THESIS_ID,
    student1Id: STUDENT1_ID,
    student1UserId: 'ITCSIU22001',
    student1Name: 'Alice Nguyen',
    student1PersonalEmail: 'alice@mail.com',
    student1Phone: '0901234567',
    student2Id: STUDENT2_ID,
    student2UserId: 'ITCSIU22002',
    student2Name: 'Bob Tran',
    student2PersonalEmail: 'bob@mail.com',
    student2Phone: '0907654321',
    instructorId: INSTRUCTOR_ID,
    thesisTitle: 'My Thesis',
    goals: 'Some goals',
    agreedRequirements: null,
    notes: null,
    thesisTopicRegistrationForm: null,
    student1: { email: 'alice@hcmiu.edu.vn', major: 'CS', program: 'CQ' },
    student2: { email: 'bob@hcmiu.edu.vn', major: 'IT', program: 'CQ' },
    instructor: { fullName: 'Dr. Smith', email: 'smith@hcmiu.edu.vn' },
    period: { code: 'HK22525', name: 'Semester 1', academicYear: '2025-2026' },
    ...overrides,
  };
}

function makeForm(overrides: Record<string, any> = {}) {
  return {
    id: 'form-uuid',
    thesisId: THESIS_ID,
    student1SignaturePath: null,
    student1SignedAt: null,
    student2SignaturePath: null,
    student2SignedAt: null,
    instructorSignaturePath: null,
    instructorSignedAt: null,
    allSigned: false,
    ...overrides,
  };
}

// ---------- suite ----------

describe('ThesisTopicRegistrationFormsService', () => {
  let service: ThesisTopicRegistrationFormsService;
  let prisma: MockPrismaService;
  let minio: ReturnType<typeof createMockMinioService>;
  let emitter: ReturnType<typeof createMockEventEmitter>;

  beforeEach(async () => {
    prisma = createMockPrismaService();
    minio = createMockMinioService();
    emitter = createMockEventEmitter();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThesisTopicRegistrationFormsService,
        { provide: PrismaService, useValue: prisma },
        { provide: MinioService, useValue: minio },
        { provide: EventEmitter2, useValue: emitter },
      ],
    }).compile();

    service = module.get<ThesisTopicRegistrationFormsService>(
      ThesisTopicRegistrationFormsService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ========================================================
  // uploadStudent1Signature
  // ========================================================
  describe('uploadStudent1Signature', () => {
    it('should upload signature, upsert form, check allSigned, and emit event', async () => {
      const thesis = makeThesis();
      const form = makeForm({ student1SignaturePath: `${THESIS_ID}/signatures/student1-signature.png` });

      // First findUnique: upload method
      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(form);
      // Second findUnique: updateAllSignedStatus
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: form,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce(form);

      const result = await service.uploadStudent1Signature(
        THESIS_ID,
        makeMockFile(),
        STUDENT1_ID,
      );

      expect(result).toEqual(form);
      expect(minio.uploadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        `${THESIS_ID}/signatures/student1-signature.png`,
        expect.any(Buffer),
        expect.objectContaining({ 'Content-Type': 'image/png', 'signature-type': 'student1' }),
      );
      expect(prisma.thesisTopicRegistrationForm.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { thesisId: THESIS_ID },
          create: expect.objectContaining({ student1SignaturePath: expect.any(String) }),
          update: expect.objectContaining({ student1SignaturePath: expect.any(String) }),
        }),
      );
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_UPLOADED,
        expect.objectContaining({
          thesisId: THESIS_ID,
          signerRole: 'student1',
          signerName: 'Alice Nguyen',
        }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.uploadStudent1Signature(THESIS_ID, makeMockFile(), STUDENT1_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when userId does not match student1Id', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.uploadStudent1Signature(THESIS_ID, makeMockFile(), 'wrong-user'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for non-PNG file', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.uploadStudent1Signature(THESIS_ID, makeMockFile('image/jpeg'), STUDENT1_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================
  // uploadStudent2Signature
  // ========================================================
  describe('uploadStudent2Signature', () => {
    it('should upload student 2 signature successfully', async () => {
      const thesis = makeThesis();
      const form = makeForm({ student2SignaturePath: `${THESIS_ID}/signatures/student2-signature.png` });

      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(form);
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: form,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce(form);

      const result = await service.uploadStudent2Signature(
        THESIS_ID,
        makeMockFile(),
        STUDENT2_ID,
      );

      expect(result).toEqual(form);
      expect(minio.uploadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        `${THESIS_ID}/signatures/student2-signature.png`,
        expect.any(Buffer),
        expect.objectContaining({ 'signature-type': 'student2' }),
      );
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_UPLOADED,
        expect.objectContaining({ signerRole: 'student2', signerName: 'Bob Tran' }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.uploadStudent2Signature(THESIS_ID, makeMockFile(), STUDENT2_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when thesis has no second student', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ student2Id: null }),
      );

      await expect(
        service.uploadStudent2Signature(THESIS_ID, makeMockFile(), STUDENT2_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException when userId does not match student2Id', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.uploadStudent2Signature(THESIS_ID, makeMockFile(), 'wrong-user'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for non-PNG file', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.uploadStudent2Signature(THESIS_ID, makeMockFile('application/pdf'), STUDENT2_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================
  // uploadInstructorSignature
  // ========================================================
  describe('uploadInstructorSignature', () => {
    it('should upload instructor signature, fetch instructor name, and emit event', async () => {
      const thesis = makeThesis();
      const form = makeForm({ instructorSignaturePath: `${THESIS_ID}/signatures/instructor-signature.png` });

      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(form);
      // updateAllSignedStatus
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: form,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce(form);
      // instructor name lookup
      prisma.user.findUnique.mockResolvedValueOnce({ fullName: 'Dr. Smith' });

      const result = await service.uploadInstructorSignature(
        THESIS_ID,
        makeMockFile(),
        INSTRUCTOR_ID,
      );

      expect(result).toEqual(form);
      expect(minio.uploadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        `${THESIS_ID}/signatures/instructor-signature.png`,
        expect.any(Buffer),
        expect.objectContaining({ 'signature-type': 'instructor' }),
      );
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: INSTRUCTOR_ID },
        select: { fullName: true },
      });
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_UPLOADED,
        expect.objectContaining({
          signerRole: 'instructor',
          signerName: 'Dr. Smith',
        }),
      );
    });

    it('should fallback to "Instructor" when user lookup returns null', async () => {
      const thesis = makeThesis();
      const form = makeForm();

      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(form);
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: form,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce(form);
      prisma.user.findUnique.mockResolvedValueOnce(null);

      await service.uploadInstructorSignature(THESIS_ID, makeMockFile(), INSTRUCTOR_ID);

      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_UPLOADED,
        expect.objectContaining({ signerName: 'Instructor' }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.uploadInstructorSignature(THESIS_ID, makeMockFile(), INSTRUCTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when instructorId does not match', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.uploadInstructorSignature(THESIS_ID, makeMockFile(), 'wrong-instructor'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for non-PNG file', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.uploadInstructorSignature(THESIS_ID, makeMockFile('image/gif'), INSTRUCTOR_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================
  // updateAllSignedStatus (tested indirectly via uploads)
  // ========================================================
  describe('updateAllSignedStatus (via upload methods)', () => {
    it('should set allSigned=true for solo project when student1 + instructor signed', async () => {
      const thesis = makeThesis({ student2Id: null });
      const formAfterUpload = makeForm({
        student1SignaturePath: 'path/s1.png',
        instructorSignaturePath: 'path/inst.png',
      });

      // uploadStudent1Signature flow
      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(formAfterUpload);
      // updateAllSignedStatus
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: formAfterUpload,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce({
        ...formAfterUpload,
        allSigned: true,
      });

      await service.uploadStudent1Signature(THESIS_ID, makeMockFile(), STUDENT1_ID);

      // allSigned should be true
      expect(prisma.thesisTopicRegistrationForm.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { allSigned: true },
        }),
      );
      // ALL_SIGNATURES_COMPLETE event emitted
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.ALL_SIGNATURES_COMPLETE,
        expect.objectContaining({ thesisId: THESIS_ID }),
      );
    });

    it('should set allSigned=true for team project when all 3 signed', async () => {
      const thesis = makeThesis();
      const formAllSigned = makeForm({
        student1SignaturePath: 'path/s1.png',
        student2SignaturePath: 'path/s2.png',
        instructorSignaturePath: 'path/inst.png',
      });

      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(formAllSigned);
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: formAllSigned,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce({
        ...formAllSigned,
        allSigned: true,
      });

      await service.uploadStudent1Signature(THESIS_ID, makeMockFile(), STUDENT1_ID);

      expect(prisma.thesisTopicRegistrationForm.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { allSigned: true } }),
      );
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.ALL_SIGNATURES_COMPLETE,
        expect.objectContaining({ thesisId: THESIS_ID }),
      );
    });

    it('should NOT set allSigned for team project when only 2 of 3 signed', async () => {
      const thesis = makeThesis();
      const formPartial = makeForm({
        student1SignaturePath: 'path/s1.png',
        student2SignaturePath: null, // missing
        instructorSignaturePath: 'path/inst.png',
      });

      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(formPartial);
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: formPartial,
      });
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce(formPartial);

      await service.uploadStudent1Signature(THESIS_ID, makeMockFile(), STUDENT1_ID);

      expect(prisma.thesisTopicRegistrationForm.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { allSigned: false } }),
      );
      // ALL_SIGNATURES_COMPLETE should NOT be emitted
      expect(emitter.emit).not.toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.ALL_SIGNATURES_COMPLETE,
        expect.anything(),
      );
    });

    it('should return false when form does not exist in updateAllSignedStatus', async () => {
      const thesis = makeThesis();

      prisma.thesis.findUnique.mockResolvedValueOnce(thesis);
      prisma.thesisTopicRegistrationForm.upsert.mockResolvedValueOnce(makeForm());
      // updateAllSignedStatus: thesis found but no form
      prisma.thesis.findUnique.mockResolvedValueOnce({
        ...thesis,
        thesisTopicRegistrationForm: null,
      });

      await service.uploadStudent1Signature(THESIS_ID, makeMockFile(), STUDENT1_ID);

      // allSigned=false in the emitted event
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_UPLOADED,
        expect.objectContaining({ allSigned: false }),
      );
    });
  });

  // ========================================================
  // getSignatureStatus
  // ========================================================
  describe('getSignatureStatus', () => {
    it('should return signature status when form exists with all signatures', async () => {
      const now = new Date();
      const form = makeForm({
        student1SignaturePath: 'path/s1.png',
        student1SignedAt: now,
        student2SignaturePath: 'path/s2.png',
        student2SignedAt: now,
        instructorSignaturePath: 'path/inst.png',
        instructorSignedAt: now,
        allSigned: true,
      });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );

      const result = await service.getSignatureStatus(THESIS_ID);

      expect(result).toEqual({
        student1Signed: true,
        student2Signed: true,
        instructorSigned: true,
        student1SignedAt: now,
        student2SignedAt: now,
        instructorSignedAt: now,
        hasSecondStudent: true,
        allSigned: true,
      });
    });

    it('should return partial signature status', async () => {
      const now = new Date();
      const form = makeForm({
        student1SignaturePath: 'path/s1.png',
        student1SignedAt: now,
        allSigned: false,
      });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );

      const result = await service.getSignatureStatus(THESIS_ID);

      expect(result.student1Signed).toBe(true);
      expect(result.student2Signed).toBe(false);
      expect(result.instructorSigned).toBe(false);
      expect(result.allSigned).toBe(false);
    });

    it('should return all false when no form exists', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: null }),
      );

      const result = await service.getSignatureStatus(THESIS_ID);

      expect(result).toEqual({
        student1Signed: false,
        student2Signed: false,
        instructorSigned: false,
        student1SignedAt: null,
        student2SignedAt: null,
        instructorSignedAt: null,
        hasSecondStudent: true,
        allSigned: false,
      });
    });

    it('should return hasSecondStudent=false for solo thesis without form', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ student2Id: null, thesisTopicRegistrationForm: null }),
      );

      const result = await service.getSignatureStatus(THESIS_ID);

      expect(result.hasSecondStudent).toBe(false);
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(service.getSignatureStatus(THESIS_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ========================================================
  // deleteStudent1Signature
  // ========================================================
  describe('deleteStudent1Signature', () => {
    it('should delete signature from MinIO, update DB, and emit event', async () => {
      const sigPath = `${THESIS_ID}/signatures/student1-signature.png`;
      const form = makeForm({ student1SignaturePath: sigPath, student1SignedAt: new Date() });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce({
        ...form,
        student1SignaturePath: null,
        student1SignedAt: null,
        allSigned: false,
      });

      await service.deleteStudent1Signature(THESIS_ID, STUDENT1_ID);

      expect(minio.deleteFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        sigPath,
      );
      expect(prisma.thesisTopicRegistrationForm.update).toHaveBeenCalledWith({
        where: { thesisId: THESIS_ID },
        data: {
          student1SignaturePath: null,
          student1SignedAt: null,
          allSigned: false,
        },
      });
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_DELETED,
        expect.objectContaining({
          thesisId: THESIS_ID,
          deletedByName: 'Alice Nguyen',
          deletedRole: 'student1',
        }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.deleteStudent1Signature(THESIS_ID, STUDENT1_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when wrong user', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.deleteStudent1Signature(THESIS_ID, 'wrong-user'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should be a no-op when no existing signature', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: makeForm() }),
      );

      await service.deleteStudent1Signature(THESIS_ID, STUDENT1_ID);

      expect(minio.deleteFile).not.toHaveBeenCalled();
      expect(prisma.thesisTopicRegistrationForm.update).not.toHaveBeenCalled();
      expect(emitter.emit).not.toHaveBeenCalled();
    });

    it('should be a no-op when form is null', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: null }),
      );

      await service.deleteStudent1Signature(THESIS_ID, STUDENT1_ID);

      expect(minio.deleteFile).not.toHaveBeenCalled();
    });
  });

  // ========================================================
  // deleteStudent2Signature
  // ========================================================
  describe('deleteStudent2Signature', () => {
    it('should delete student 2 signature successfully', async () => {
      const sigPath = `${THESIS_ID}/signatures/student2-signature.png`;
      const form = makeForm({ student2SignaturePath: sigPath, student2SignedAt: new Date() });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce({
        ...form,
        student2SignaturePath: null,
      });

      await service.deleteStudent2Signature(THESIS_ID, STUDENT2_ID);

      expect(minio.deleteFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        sigPath,
      );
      expect(prisma.thesisTopicRegistrationForm.update).toHaveBeenCalledWith({
        where: { thesisId: THESIS_ID },
        data: {
          student2SignaturePath: null,
          student2SignedAt: null,
          allSigned: false,
        },
      });
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_DELETED,
        expect.objectContaining({
          deletedByName: 'Bob Tran',
          deletedRole: 'student2',
        }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.deleteStudent2Signature(THESIS_ID, STUDENT2_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when wrong user', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.deleteStudent2Signature(THESIS_ID, 'wrong-user'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should be a no-op when no existing signature', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: makeForm() }),
      );

      await service.deleteStudent2Signature(THESIS_ID, STUDENT2_ID);

      expect(minio.deleteFile).not.toHaveBeenCalled();
      expect(emitter.emit).not.toHaveBeenCalled();
    });
  });

  // ========================================================
  // deleteInstructorSignature
  // ========================================================
  describe('deleteInstructorSignature', () => {
    it('should delete instructor signature, fetch name, and emit event', async () => {
      const sigPath = `${THESIS_ID}/signatures/instructor-signature.png`;
      const form = makeForm({
        instructorSignaturePath: sigPath,
        instructorSignedAt: new Date(),
      });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce({
        ...form,
        instructorSignaturePath: null,
      });
      prisma.user.findUnique.mockResolvedValueOnce({ fullName: 'Dr. Smith' });

      await service.deleteInstructorSignature(THESIS_ID, INSTRUCTOR_ID);

      expect(minio.deleteFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        sigPath,
      );
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: INSTRUCTOR_ID },
        select: { fullName: true },
      });
      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_DELETED,
        expect.objectContaining({
          deletedByName: 'Dr. Smith',
          deletedRole: 'instructor',
        }),
      );
    });

    it('should fallback to "Instructor" when user lookup returns null', async () => {
      const sigPath = `${THESIS_ID}/signatures/instructor-signature.png`;
      const form = makeForm({ instructorSignaturePath: sigPath, instructorSignedAt: new Date() });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );
      prisma.thesisTopicRegistrationForm.update.mockResolvedValueOnce(form);
      prisma.user.findUnique.mockResolvedValueOnce(null);

      await service.deleteInstructorSignature(THESIS_ID, INSTRUCTOR_ID);

      expect(emitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.SIGNATURE_DELETED,
        expect.objectContaining({ deletedByName: 'Instructor' }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.deleteInstructorSignature(THESIS_ID, INSTRUCTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when wrong instructor', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await expect(
        service.deleteInstructorSignature(THESIS_ID, 'wrong-instructor'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should be a no-op when no existing signature', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: makeForm() }),
      );

      await service.deleteInstructorSignature(THESIS_ID, INSTRUCTOR_ID);

      expect(minio.deleteFile).not.toHaveBeenCalled();
      expect(emitter.emit).not.toHaveBeenCalled();
    });
  });

  // ========================================================
  // downloadFormWithoutSignatures
  // ========================================================
  describe('downloadFormWithoutSignatures', () => {
    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.downloadFormWithoutSignatures(THESIS_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return buffer, fileName, and mimeType for valid thesis', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      const result = await service.downloadFormWithoutSignatures(THESIS_ID);

      expect(result).toEqual(
        expect.objectContaining({
          fileName: 'DangKyDeTai_ITCSIU22001_unsigned.docx',
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
      );
      expect(result.buffer).toBeInstanceOf(Buffer);
    });

    it('should include thesis relations in the query', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await service.downloadFormWithoutSignatures(THESIS_ID);

      expect(prisma.thesis.findUnique).toHaveBeenCalledWith({
        where: { id: THESIS_ID },
        include: {
          student1: true,
          student2: true,
          instructor: true,
          period: true,
        },
      });
    });
  });

  // ========================================================
  // downloadFormWithSignatures
  // ========================================================
  describe('downloadFormWithSignatures', () => {
    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.downloadFormWithSignatures(THESIS_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should download all available signatures from MinIO', async () => {
      const form = makeForm({
        student1SignaturePath: 'path/s1.png',
        student1SignedAt: new Date(),
        student2SignaturePath: 'path/s2.png',
        student2SignedAt: new Date(),
        instructorSignaturePath: 'path/inst.png',
        instructorSignedAt: new Date(),
      });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );

      const result = await service.downloadFormWithSignatures(THESIS_ID);

      expect(minio.downloadFile).toHaveBeenCalledTimes(3);
      expect(minio.downloadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        'path/s1.png',
      );
      expect(minio.downloadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        'path/s2.png',
      );
      expect(minio.downloadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        'path/inst.png',
      );
      expect(result.fileName).toBe(
        'DangKyDeTai_ITCSIU22001_signed_s1_s2_inst.docx',
      );
    });

    it('should generate unsigned filename when no signatures exist', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: null }),
      );

      const result = await service.downloadFormWithSignatures(THESIS_ID);

      expect(minio.downloadFile).not.toHaveBeenCalled();
      expect(result.fileName).toBe('DangKyDeTai_ITCSIU22001_unsigned.docx');
    });

    it('should generate partial signed filename when only student1 signed', async () => {
      const form = makeForm({
        student1SignaturePath: 'path/s1.png',
        student1SignedAt: new Date(),
      });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );

      const result = await service.downloadFormWithSignatures(THESIS_ID);

      expect(minio.downloadFile).toHaveBeenCalledTimes(1);
      expect(result.fileName).toBe('DangKyDeTai_ITCSIU22001_signed_s1.docx');
    });

    it('should handle MinIO download errors gracefully and continue', async () => {
      const form = makeForm({
        student1SignaturePath: 'path/s1.png',
        student1SignedAt: new Date(),
        instructorSignaturePath: 'path/inst.png',
        instructorSignedAt: new Date(),
      });
      prisma.thesis.findUnique.mockResolvedValueOnce(
        makeThesis({ thesisTopicRegistrationForm: form }),
      );

      // student1 download fails, instructor succeeds
      minio.downloadFile
        .mockRejectedValueOnce(new Error('S3 error'))
        .mockResolvedValueOnce(Buffer.from('inst-sig'));

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      const result = await service.downloadFormWithSignatures(THESIS_ID);

      // student1 failed so only instructor shows up in filename
      expect(result.fileName).toBe('DangKyDeTai_ITCSIU22001_signed_inst.docx');
      consoleSpy.mockRestore();
    });

    it('should include thesisTopicRegistrationForm in the query', async () => {
      prisma.thesis.findUnique.mockResolvedValueOnce(makeThesis());

      await service.downloadFormWithSignatures(THESIS_ID);

      expect(prisma.thesis.findUnique).toHaveBeenCalledWith({
        where: { id: THESIS_ID },
        include: expect.objectContaining({
          thesisTopicRegistrationForm: true,
          student1: true,
          student2: true,
          instructor: true,
          period: true,
        }),
      });
    });
  });
});
