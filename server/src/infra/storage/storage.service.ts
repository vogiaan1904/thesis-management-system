import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as Minio from 'minio';
import { Readable } from 'stream';
import { AppConfigService } from '@/shared/services/config.service';
import { STORAGE_TOKEN } from './storage.decorator';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);

  public readonly BUCKETS: {
    THESIS_REGISTRATION_FORMS: string;
    TRANSCRIPTS: string;
    REPORTS: string;
    VERIFICATION_FILES: string;
    ENROLLMENT_FILES: string;
  };

  constructor(
    @Inject(STORAGE_TOKEN) private readonly client: Minio.Client,
    private readonly configService: AppConfigService,
  ) {
    this.BUCKETS = configService.storageConfig.buckets;
  }

  async onModuleInit() {
    await this.createBucketsIfNotExist();
  }

  /**
   * Create all required buckets on startup
   */
  private async createBucketsIfNotExist() {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    for (const [name, bucketName] of Object.entries(this.BUCKETS)) {
      try {
        const exists = await this.client.bucketExists(bucketName);
        if (!exists) {
          await this.client.makeBucket(bucketName, 'us-east-1');
          this.logger.log(`Bucket created: ${bucketName}`);
        } else {
          this.logger.log(`Bucket exists: ${bucketName}`);
        }
      } catch (error) {
        this.logger.error(`Error with bucket ${bucketName}:`, error);
      }
    }
  }

  /**
   * Upload file from buffer
   */
  async uploadFile(
    bucketName: string,
    objectName: string,
    buffer: Buffer,
    metadata?: Record<string, string>,
  ): Promise<string> {
    try {
      const stream = Readable.from(buffer);

      await this.client.putObject(
        bucketName,
        objectName,
        stream,
        buffer.length,
        metadata,
      );

      this.logger.log(`File uploaded: ${bucketName}/${objectName}`);
      return objectName;
    } catch (error) {
      this.logger.error('Error uploading file:', error);
      throw error;
    }
  }

  /**
   * Upload file from stream
   */
  async uploadStream(
    bucketName: string,
    objectName: string,
    stream: Readable,
    size: number,
    metadata?: Record<string, string>,
  ): Promise<string> {
    try {
      await this.client.putObject(
        bucketName,
        objectName,
        stream,
        size,
        metadata,
      );

      this.logger.log(`Stream uploaded: ${bucketName}/${objectName}`);
      return objectName;
    } catch (error) {
      this.logger.error('Error uploading stream:', error);
      throw error;
    }
  }

  /**
   * Download file as buffer
   */
  async downloadFile(bucketName: string, objectName: string): Promise<Buffer> {
    try {
      const dataStream = await this.client.getObject(bucketName, objectName);

      return new Promise<Buffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        dataStream.on('data', (chunk) => chunks.push(chunk));
        dataStream.on('end', () => resolve(Buffer.concat(chunks)));
        dataStream.on('error', reject);
      });
    } catch (error) {
      this.logger.error('Error downloading file:', error);
      throw error;
    }
  }

  /**
   * Download file as stream
   */
  async downloadStream(
    bucketName: string,
    objectName: string,
  ): Promise<Readable> {
    try {
      return await this.client.getObject(bucketName, objectName);
    } catch (error) {
      this.logger.error('Error downloading stream:', error);
      throw error;
    }
  }

  /**
   * Get presigned download URL (temporary public link)
   * Useful for direct downloads from frontend
   */
  async getPresignedUrl(
    bucketName: string,
    objectName: string,
    expirySeconds: number = 3600, // 1 hour default
  ): Promise<string> {
    try {
      return await this.client.presignedGetObject(
        bucketName,
        objectName,
        expirySeconds,
      );
    } catch (error) {
      this.logger.error('Error generating presigned URL:', error);
      throw error;
    }
  }

  /**
   * Get presigned upload URL (for direct upload from frontend)
   */
  async getPresignedUploadUrl(
    bucketName: string,
    objectName: string,
    expirySeconds: number = 3600,
  ): Promise<string> {
    try {
      return await this.client.presignedPutObject(
        bucketName,
        objectName,
        expirySeconds,
      );
    } catch (error) {
      this.logger.error('Error generating presigned upload URL:', error);
      throw error;
    }
  }

  /**
   * Delete file
   */
  async deleteFile(bucketName: string, objectName: string): Promise<void> {
    try {
      await this.client.removeObject(bucketName, objectName);
      this.logger.log(`File deleted: ${bucketName}/${objectName}`);
    } catch (error) {
      this.logger.error('Error deleting file:', error);
      throw error;
    }
  }

  /**
   * Delete multiple files
   */
  async deleteFiles(bucketName: string, objectNames: string[]): Promise<void> {
    try {
      await this.client.removeObjects(bucketName, objectNames);
      this.logger.log(
        `Files deleted: ${objectNames.length} files from ${bucketName}`,
      );
    } catch (error) {
      this.logger.error('Error deleting files:', error);
      throw error;
    }
  }

  /**
   * Check if file exists
   */
  async fileExists(bucketName: string, objectName: string): Promise<boolean> {
    try {
      await this.client.statObject(bucketName, objectName);
      return true;
    } catch (error) {
      if (error.code === 'NotFound') {
        return false;
      }
      throw error;
    }
  }

  /**
   * Get file metadata
   */
  async getFileMetadata(bucketName: string, objectName: string) {
    try {
      return await this.client.statObject(bucketName, objectName);
    } catch (error) {
      this.logger.error('Error getting file metadata:', error);
      throw error;
    }
  }

  /**
   * List files in bucket with prefix
   */
  async listFiles(bucketName: string, prefix?: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const objectsList: string[] = [];
      const stream = this.client.listObjects(bucketName, prefix, true);

      stream.on('data', (obj) => {
        if (obj.name) {
          objectsList.push(obj.name);
        }
      });

      stream.on('end', () => resolve(objectsList));
      stream.on('error', reject);
    });
  }

  /**
   * List files with details
   */
  async listFilesWithDetails(
    bucketName: string,
    prefix?: string,
  ): Promise<Minio.BucketItem[]> {
    return new Promise((resolve, reject) => {
      const objectsList: Minio.BucketItem[] = [];
      const stream = this.client.listObjects(bucketName, prefix, true);

      stream.on('data', (obj) => {
        if (obj.name) {
          objectsList.push(obj as Minio.BucketItem);
        }
      });

      stream.on('end', () => resolve(objectsList));
      stream.on('error', reject);
    });
  }

  /**
   * Copy file from one location to another
   */
  async copyFile(
    sourceBucket: string,
    sourceObject: string,
    destBucket: string,
    destObject: string,
  ): Promise<void> {
    try {
      await this.client.copyObject(
        destBucket,
        destObject,
        `/${sourceBucket}/${sourceObject}`,
      );
      this.logger.log(
        `File copied: ${sourceBucket}/${sourceObject} -> ${destBucket}/${destObject}`,
      );
    } catch (error) {
      this.logger.error('Error copying file:', error);
      throw error;
    }
  }

  /**
   * Get bucket policy
   */
  async getBucketPolicy(bucketName: string): Promise<string> {
    try {
      return await this.client.getBucketPolicy(bucketName);
    } catch (error) {
      this.logger.error('Error getting bucket policy:', error);
      throw error;
    }
  }

  /**
   * Set bucket policy (for public access, etc.)
   */
  async setBucketPolicy(bucketName: string, policy: string): Promise<void> {
    try {
      await this.client.setBucketPolicy(bucketName, policy);
      this.logger.log(`Bucket policy set for: ${bucketName}`);
    } catch (error) {
      this.logger.error('Error setting bucket policy:', error);
      throw error;
    }
  }

  /**
   * Get file size
   */
  async getFileSize(bucketName: string, objectName: string): Promise<number> {
    try {
      const stat = await this.client.statObject(bucketName, objectName);
      return stat.size;
    } catch (error) {
      this.logger.error('Error getting file size:', error);
      throw error;
    }
  }

  /**
   * Check if bucket exists
   */
  async bucketExists(bucketName: string): Promise<boolean> {
    try {
      return await this.client.bucketExists(bucketName);
    } catch (error) {
      this.logger.error('Error checking bucket existence:', error);
      throw error;
    }
  }

  /**
   * Create bucket
   */
  async createBucket(
    bucketName: string,
    region: string = 'us-east-1',
  ): Promise<void> {
    try {
      await this.client.makeBucket(bucketName, region);
      this.logger.log(`Bucket created: ${bucketName}`);
    } catch (error) {
      this.logger.error('Error creating bucket:', error);
      throw error;
    }
  }

  /**
   * Delete bucket
   */
  async deleteBucket(bucketName: string): Promise<void> {
    try {
      await this.client.removeBucket(bucketName);
      this.logger.log(`Bucket deleted: ${bucketName}`);
    } catch (error) {
      this.logger.error('Error deleting bucket:', error);
      throw error;
    }
  }

  /**
   * Get direct S3 client (for advanced operations)
   */
  getClient(): Minio.Client {
    return this.client;
  }
}
