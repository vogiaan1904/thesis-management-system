import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { MinioService } from '../../infra/minio/minio.service';
import { UploadVerificationDto } from './dto/upload-verification.dto';

@Injectable()
export class VerificationService {
  constructor(
    private prisma: PrismaService,
    private minioService: MinioService,
    @InjectQueue('verification') private verificationQueue: Queue,
  ) {}

  async uploadAndVerify(
    fileBuffer: Buffer,
    fileName: string,
    uploadedBy: string,
    uploadDto: UploadVerificationDto,
  ) {
    // Generate unique object name for MinIO
    const timestamp = Date.now();
    const objectName = `${uploadDto.semester}/${timestamp}_${fileName}`;

    // Upload file to MinIO
    await this.minioService.uploadFile(
      this.minioService.BUCKETS.VERIFICATION_FILES,
      objectName,
      fileBuffer,
      {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'uploaded-by': uploadedBy,
        'original-filename': fileName,
        period: uploadDto.semester,
      },
    );

    // Create verification batch record
    const batch = await this.prisma.verificationBatch.create({
      data: {
        period: uploadDto.semester,
        fileName: fileName,
        filePath: objectName, // Store MinIO object path for reprocessing
        uploadedBy: uploadedBy,
        results: { total: 0, verified: 0, invalidCredits: 0, notEnrolled: 0 },
      },
    });

    // Add job to queue for processing
    await this.verificationQueue.add('verify-excel', {
      batchId: batch.id,
      filePath: objectName, // Pass MinIO object path to processor
    });

    return {
      batchId: batch.id,
      message: 'Verification started. You will be notified when complete.',
    };
  }

  async getHistory() {
    return this.prisma.verificationBatch.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getLatest() {
    return this.prisma.verificationBatch.findFirst({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getBatch(batchId: string) {
    const batch = await this.prisma.verificationBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new NotFoundException('Verification batch not found');
    }

    return batch;
  }

  async reprocessBatch(batchId: string) {
    const batch = await this.prisma.verificationBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new NotFoundException('Verification batch not found');
    }

    // Re-add job to queue with the stored MinIO object path
    await this.verificationQueue.add('verify-excel', {
      batchId: batch.id,
      filePath: batch.filePath, // MinIO object path
    });

    return {
      message: 'Verification restarted for batch ' + batchId,
    };
  }
}
