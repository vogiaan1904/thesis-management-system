import { Test, TestingModule } from '@nestjs/testing';
import type { Express } from 'express';
import { InstructorsService } from './instructors.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { BadRequestException } from '@nestjs/common';

describe('InstructorsService — saved signature', () => {
  let service: InstructorsService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let minio: {
    uploadFile: jest.Mock;
    downloadFile: jest.Mock;
    deleteFile: jest.Mock;
    BUCKETS: { THESIS_REGISTRATION_FORMS: string };
  };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    minio = {
      uploadFile: jest.fn(),
      downloadFile: jest.fn(),
      deleteFile: jest.fn(),
      BUCKETS: { THESIS_REGISTRATION_FORMS: 'thesis-registration-forms' },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstructorsService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: minio },
      ],
    }).compile();

    service = module.get<InstructorsService>(InstructorsService);
  });

  describe('saveSignature', () => {
    it('should upload PNG to storage at correct path', async () => {
      const file = {
        mimetype: 'image/png',
        buffer: Buffer.from('test-png'),
      } as Express.Multer.File;

      await service.saveSignature('user-123', file);

      expect(minio.uploadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        'instructors/user-123/saved-signature.png',
        file.buffer,
        { 'Content-Type': 'image/png' },
      );
    });

    it('should reject non-PNG files', async () => {
      const file = {
        mimetype: 'image/jpeg',
        buffer: Buffer.from('test'),
      } as Express.Multer.File;

      await expect(service.saveSignature('user-123', file)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getSavedSignature', () => {
    it('should return buffer when signature exists', async () => {
      const buf = Buffer.from('signature-data');
      minio.downloadFile.mockResolvedValue(buf);

      const result = await service.getSavedSignature('user-123');

      expect(result).toBe(buf);
      expect(minio.downloadFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        'instructors/user-123/saved-signature.png',
      );
    });

    it('should return null when no saved signature', async () => {
      minio.downloadFile.mockRejectedValue(new Error('Not found'));

      const result = await service.getSavedSignature('user-123');

      expect(result).toBeNull();
    });
  });

  describe('deleteSavedSignature', () => {
    it('should delete from MinIO', async () => {
      await service.deleteSavedSignature('user-123');

      expect(minio.deleteFile).toHaveBeenCalledWith(
        'thesis-registration-forms',
        'instructors/user-123/saved-signature.png',
      );
    });

    it('should not throw if file does not exist', async () => {
      minio.deleteFile.mockRejectedValue(new Error('Not found'));

      await expect(
        service.deleteSavedSignature('user-123'),
      ).resolves.not.toThrow();
    });
  });
});
