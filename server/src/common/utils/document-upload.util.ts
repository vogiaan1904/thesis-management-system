import { BadRequestException } from '@nestjs/common';
import { memoryStorage } from 'multer';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const ALLOWED_MIMES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
];
const ALLOWED_EXTENSIONS = /\.(pdf|docx|doc)$/i;

/** Multer options for thesis and pre-thesis deliverables (files go to S3, not disk). */
export const documentUploadOptions: MulterOptions = {
  storage: memoryStorage(),
  fileFilter: (_req, file, callback) => {
    if (
      ALLOWED_MIMES.includes(file.mimetype) &&
      ALLOWED_EXTENSIONS.test(file.originalname)
    ) {
      callback(null, true);
    } else {
      callback(
        new BadRequestException('Only PDF and DOCX files are allowed'),
        false,
      );
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
  },
};
