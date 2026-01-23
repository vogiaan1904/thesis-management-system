# Pre-Thesis and Thesis Separation - Server Implementation Plan

This document provides detailed implementation guidance for backend changes to support the two-course workflow.

---

## Table of Contents

1. [Database Schema Changes](#database-schema-changes)
2. [New Modules](#new-modules)
3. [Updated Modules](#updated-modules)
4. [Authorization & Guards](#authorization--guards)
5. [MinIO Configuration](#minio-configuration)
6. [Migration Strategy](#migration-strategy)
7. [Testing Strategy](#testing-strategy)
8. [API Endpoints Reference](#api-endpoints-reference)

---

## Database Schema Changes

### File: `prisma/schema.prisma`

#### 1. New Models

```prisma
// Course enrollment data from EDUSoft Excel
model CourseEnrollment {
  id          String      @id @default(cuid())
  periodId    String
  period      Period      @relation(fields: [periodId], references: [id], onDelete: Cascade)
  courseType  CourseType
  studentId   String      // EDUSoft student ID
  studentName String
  credits     Int
  major       String      // IT, CS, DS
  program     String      // CQ, CN, B2, SN, VLVH, TX
  batchId     String
  batch       EnrollmentBatch @relation(fields: [batchId], references: [id], onDelete: Cascade)
  createdAt   DateTime    @default(now())

  @@index([periodId, courseType])
  @@index([studentId])
  @@index([batchId])
  @@map("course_enrollments")
}

// Excel upload batch tracking
model EnrollmentBatch {
  id              String      @id @default(cuid())
  periodId        String
  period          Period      @relation(fields: [periodId], references: [id], onDelete: Cascade)
  courseType      CourseType
  fileName        String
  fileUrl         String      // MinIO path
  uploadedBy      String
  uploader        User        @relation(fields: [uploadedBy], references: [id])
  uploadedAt      DateTime    @default(now())
  totalStudents   Int
  processedAt     DateTime?
  status          BatchStatus @default(PENDING)

  enrollments     CourseEnrollment[]
  discrepancies   VerificationDiscrepancy[]

  @@index([periodId, courseType])
  @@map("enrollment_batches")
}

// Verification discrepancies between TMS and EDUSoft
model VerificationDiscrepancy {
  id                String          @id @default(cuid())
  periodId          String
  period            Period          @relation(fields: [periodId], references: [id], onDelete: Cascade)
  courseType        CourseType
  batchId           String
  batch             EnrollmentBatch @relation(fields: [batchId], references: [id], onDelete: Cascade)
  discrepancyType   DiscrepancyType
  studentId         String
  studentName       String
  relatedEntityId   String?         // Registration ID or Thesis ID
  status            DiscrepancyStatus @default(PENDING)
  resolution        String?
  resolvedBy        String?
  resolver          User?           @relation(fields: [resolvedBy], references: [id])
  resolvedAt        DateTime?
  createdAt         DateTime        @default(now())

  @@index([periodId, courseType])
  @@index([status])
  @@index([discrepancyType])
  @@map("verification_discrepancies")
}
```

#### 2. New Enums

```prisma
enum CourseType {
  PRE_THESIS
  THESIS
}

enum BatchStatus {
  PENDING
  PROCESSING
  COMPLETED
  FAILED
}

enum DiscrepancyType {
  STUDENT_IN_EDUSOFT_NOT_TMS
  STUDENT_IN_TMS_NOT_EDUSOFT
}

enum DiscrepancyStatus {
  PENDING
  RESOLVED
  IGNORED
}

enum RegistrationType {
  PRE_THESIS_APPLICATION
  THESIS_REGISTRATION
}
```

#### 3. Modified Models

```prisma
model Registration {
  id            String            @id @default(cuid())
  studentId     String
  student       User              @relation(fields: [studentId], references: [id])
  periodId      String
  period        Period            @relation(fields: [periodId], references: [id], onDelete: Cascade)

  // NOW OPTIONAL - one of these will be set
  topicId       String?           // For pre-thesis applications
  topic         Topic?            @relation(fields: [topicId], references: [id], onDelete: Cascade)

  thesisId      String?           // For thesis registrations
  thesis        Thesis?           @relation(fields: [thesisId], references: [id], onDelete: Cascade)

  // NEW FIELD
  registrationType RegistrationType @default(PRE_THESIS_APPLICATION)

  status        RegistrationStatus

  // Project details (optional for thesis registrations)
  thesisTitle         String?
  thesisGoals         String?
  thesisRequirements  String?
  teamMember2Id       String?
  teamMember2Name     String?

  // Other fields...
  creditsClaimed      Int?
  creditsVerified     Int?
  motivationLetter    String?
  instructorComment   String?
  adminComment        String?

  createdAt     DateTime          @default(now())
  updatedAt     DateTime          @updatedAt

  registrationForm RegistrationForm?

  @@index([studentId])
  @@index([periodId])
  @@index([topicId])
  @@index([thesisId])
  @@index([periodId, registrationType])
  @@map("registrations")
}

model Thesis {
  id                    String           @id @default(cuid())
  periodId              String
  period                Period           @relation(fields: [periodId], references: [id], onDelete: Cascade)
  instructorId          String
  instructor            User             @relation("InstructorTheses", fields: [instructorId], references: [id])

  // REMOVE topicId - thesis not linked to topics
  // topicId            String?
  // topic              Topic?

  // Student 1 (primary) - REQUIRED
  student1Id            String
  student1              User             @relation("ThesisStudent1", fields: [student1Id], references: [id])
  student1Name          String
  student1PersonalEmail String?
  student1Phone         String?

  // Student 2 (optional for team projects)
  student2Id            String?
  student2              User?            @relation("ThesisStudent2", fields: [student2Id], references: [id])
  student2Name          String?
  student2PersonalEmail String?
  student2Phone         String?

  // Project details
  thesisTitle           String
  goals                 String
  agreedRequirements    String?

  // Instructors
  extraInstructors      Json?            // Array of ExtraInstructor objects

  status                ThesisStatus

  // Relations
  registrations         Registration[]   // Multiple registrations (one per student)
  submissions           ThesisSubmission[]

  createdAt             DateTime         @default(now())
  updatedAt             DateTime         @updatedAt

  @@index([student1Id])
  @@index([student2Id])
  @@index([periodId])
  @@index([instructorId])
  @@map("theses")
}

model User {
  // ... existing fields and relations ...

  // NEW RELATIONS
  thesesAsStudent1          Thesis[] @relation("ThesisStudent1")
  thesesAsStudent2          Thesis[] @relation("ThesisStudent2")
  uploadedEnrollmentBatches EnrollmentBatch[]
  resolvedDiscrepancies     VerificationDiscrepancy[]
}

model Period {
  // ... existing fields and relations ...

  // NEW RELATIONS
  courseEnrollments         CourseEnrollment[]
  enrollmentBatches         EnrollmentBatch[]
  verificationDiscrepancies VerificationDiscrepancy[]
}
```

---

## New Modules

### 1. Course Enrollments Module

**Directory:** `src/modules/course-enrollments/`

#### Structure

```
course-enrollments/
├── course-enrollments.module.ts
├── course-enrollments.controller.ts
├── course-enrollments.service.ts
├── course-enrollments.processor.ts
├── dto/
│   ├── upload-excel.dto.ts
│   ├── filter-enrollments.dto.ts
│   └── reprocess-batch.dto.ts
└── interfaces/
    └── excel-row.interface.ts
```

#### Controller: `course-enrollments.controller.ts`

```typescript
import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole, User } from '@prisma/client';
import { CourseEnrollmentsService } from './course-enrollments.service';
import { UploadExcelDto, FilterEnrollmentsDto } from './dto';

@Controller('course-enrollments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class CourseEnrollmentsController {
  constructor(
    private readonly courseEnrollmentsService: CourseEnrollmentsService,
  ) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (req, file, cb) => {
        if (
          !file.originalname.match(/\.(xlsx|xls)$/) ||
          !file.mimetype.includes('spreadsheet')
        ) {
          return cb(
            new BadRequestException('Only Excel files are allowed'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadExcel(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadExcelDto,
    @CurrentUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('Excel file is required');
    }

    return this.courseEnrollmentsService.uploadExcel(
      file,
      dto.periodId,
      dto.courseType,
      user.id,
    );
  }

  @Get('batches')
  async getBatches(@Query() filters: { periodId?: string; courseType?: string }) {
    return this.courseEnrollmentsService.findAllBatches(filters);
  }

  @Get()
  async getEnrollments(@Query() filters: FilterEnrollmentsDto) {
    return this.courseEnrollmentsService.findAllEnrollments(filters);
  }

  @Post('batches/:id/reprocess')
  async reprocessBatch(@Param('id') batchId: string) {
    return this.courseEnrollmentsService.reprocessBatch(batchId);
  }
}
```

#### Service: `course-enrollments.service.ts`

```typescript
import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { MinioService } from '../../infra/minio/minio.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CourseType, BatchStatus } from '@prisma/client';
import * as XLSX from 'xlsx';

const BUCKETS = {
  ENROLLMENT_FILES: 'enrollment-files',
};

@Injectable()
export class CourseEnrollmentsService {
  private readonly logger = new Logger(CourseEnrollmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly minioService: MinioService,
    @InjectQueue('enrollment-queue') private readonly enrollmentQueue: Queue,
  ) {}

  async uploadExcel(
    file: Express.Multer.File,
    periodId: string,
    courseType: CourseType,
    uploadedBy: string,
  ) {
    // Check if there's already a PROCESSING batch for this period/courseType
    const processingBatch = await this.prisma.enrollmentBatch.findFirst({
      where: {
        periodId,
        courseType,
        status: BatchStatus.PROCESSING,
      },
    });

    if (processingBatch) {
      throw new BadRequestException(
        'Another Excel file is currently being processed. Please wait.',
      );
    }

    // Upload to MinIO
    const timestamp = Date.now();
    const objectName = `${periodId}/${courseType}/${timestamp}_${file.originalname}`;

    const fileUrl = await this.minioService.uploadFile(
      BUCKETS.ENROLLMENT_FILES,
      objectName,
      file.buffer,
      file.mimetype,
    );

    // Create EnrollmentBatch
    const batch = await this.prisma.enrollmentBatch.create({
      data: {
        periodId,
        courseType,
        fileName: file.originalname,
        fileUrl: objectName,
        uploadedBy,
        totalStudents: 0, // Will be updated after processing
        status: BatchStatus.PENDING,
      },
    });

    // Queue processing job
    await this.enrollmentQueue.add('process-enrollment-excel', {
      batchId: batch.id,
      fileUrl: objectName,
    });

    return {
      batchId: batch.id,
      message: 'Excel file uploaded successfully. Processing started.',
    };
  }

  async processEnrollmentExcel(batchId: string, fileUrl: string): Promise<void> {
    // Update batch status to PROCESSING
    await this.prisma.enrollmentBatch.update({
      where: { id: batchId },
      data: { status: BatchStatus.PROCESSING },
    });

    try {
      const batch = await this.prisma.enrollmentBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        throw new Error(`Batch ${batchId} not found`);
      }

      // Download from MinIO
      this.logger.log(`Downloading Excel from MinIO: ${fileUrl}`);
      const fileBuffer = await this.minioService.downloadFile(
        BUCKETS.ENROLLMENT_FILES,
        fileUrl,
      );

      // Parse Excel
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet);

      this.logger.log(`Parsed ${rows.length} rows from Excel`);

      // Validate and create CourseEnrollment records
      const enrollments = [];
      for (const row of rows) {
        // Validate required fields
        if (!row['Student ID'] || !row['Student Name'] || !row['Credits']) {
          this.logger.warn(`Skipping invalid row: ${JSON.stringify(row)}`);
          continue;
        }

        const enrollment = {
          periodId: batch.periodId,
          courseType: batch.courseType,
          studentId: String(row['Student ID']).trim().toUpperCase(),
          studentName: String(row['Student Name']).trim(),
          credits: parseInt(row['Credits']),
          major: String(row['Major'] || '').trim(),
          program: String(row['Program'] || '').trim(),
          batchId,
        };

        enrollments.push(enrollment);
      }

      this.logger.log(`Creating ${enrollments.length} enrollment records`);

      // Bulk create (delete existing for this batch first)
      await this.prisma.$transaction([
        this.prisma.courseEnrollment.deleteMany({ where: { batchId } }),
        this.prisma.courseEnrollment.createMany({ data: enrollments }),
      ]);

      // Update batch with total students and mark COMPLETED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: {
          totalStudents: enrollments.length,
          processedAt: new Date(),
          status: BatchStatus.COMPLETED,
        },
      });

      this.logger.log(`Batch ${batchId} processed successfully`);

      // Trigger verification discrepancy detection
      const { VerificationDiscrepanciesService } = await import(
        '../verification-discrepancies/verification-discrepancies.service'
      );
      const verificationService = new VerificationDiscrepanciesService(this.prisma);
      await verificationService.detectDiscrepancies(batchId);

    } catch (error) {
      this.logger.error(`Failed to process batch ${batchId}:`, error);

      // Mark batch as FAILED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: { status: BatchStatus.FAILED },
      });

      throw error;
    }
  }

  async findAllBatches(filters: { periodId?: string; courseType?: string }) {
    return this.prisma.enrollmentBatch.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType as CourseType,
      },
      orderBy: { uploadedAt: 'desc' },
      include: {
        uploader: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }

  async findAllEnrollments(filters: {
    periodId?: string;
    courseType?: string;
    batchId?: string;
  }) {
    return this.prisma.courseEnrollment.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType as CourseType,
        batchId: filters.batchId,
      },
      orderBy: { studentId: 'asc' },
    });
  }

  async reprocessBatch(batchId: string) {
    const batch = await this.prisma.enrollmentBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new BadRequestException('Batch not found');
    }

    if (batch.status === BatchStatus.PROCESSING) {
      throw new BadRequestException('Batch is already being processed');
    }

    // Queue reprocessing
    await this.enrollmentQueue.add('process-enrollment-excel', {
      batchId: batch.id,
      fileUrl: batch.fileUrl,
    });

    return {
      message: 'Batch reprocessing started',
    };
  }
}
```

#### Processor: `course-enrollments.processor.ts`

```typescript
import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { CourseEnrollmentsService } from './course-enrollments.service';

@Processor('enrollment-queue')
export class CourseEnrollmentsProcessor {
  private readonly logger = new Logger(CourseEnrollmentsProcessor.name);

  constructor(
    private readonly courseEnrollmentsService: CourseEnrollmentsService,
  ) {}

  @Process('process-enrollment-excel')
  async handleProcessExcel(job: Job<{ batchId: string; fileUrl: string }>) {
    this.logger.log(`Processing enrollment Excel for batch ${job.data.batchId}`);

    try {
      await this.courseEnrollmentsService.processEnrollmentExcel(
        job.data.batchId,
        job.data.fileUrl,
      );
      this.logger.log(`Completed processing batch ${job.data.batchId}`);
    } catch (error) {
      this.logger.error(`Failed to process batch ${job.data.batchId}:`, error);
      throw error;
    }
  }
}
```

#### DTOs

```typescript
// dto/upload-excel.dto.ts
import { IsString, IsEnum } from 'class-validator';
import { CourseType } from '@prisma/client';

export class UploadExcelDto {
  @IsString()
  periodId: string;

  @IsEnum(CourseType)
  courseType: CourseType;
}

// dto/filter-enrollments.dto.ts
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { CourseType } from '@prisma/client';

export class FilterEnrollmentsDto {
  @IsString()
  @IsOptional()
  periodId?: string;

  @IsEnum(CourseType)
  @IsOptional()
  courseType?: CourseType;

  @IsString()
  @IsOptional()
  batchId?: string;
}
```

#### Module Registration

```typescript
// course-enrollments.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CourseEnrollmentsController } from './course-enrollments.controller';
import { CourseEnrollmentsService } from './course-enrollments.service';
import { CourseEnrollmentsProcessor } from './course-enrollments.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'enrollment-queue',
    }),
  ],
  controllers: [CourseEnrollmentsController],
  providers: [CourseEnrollmentsService, CourseEnrollmentsProcessor],
  exports: [CourseEnrollmentsService],
})
export class CourseEnrollmentsModule {}
```

### 2. Verification Discrepancies Module

**Directory:** `src/modules/verification-discrepancies/`

#### Structure

```
verification-discrepancies/
├── verification-discrepancies.module.ts
├── verification-discrepancies.controller.ts
├── verification-discrepancies.service.ts
└── dto/
    ├── filter-discrepancies.dto.ts
    ├── resolve-discrepancy.dto.ts
    └── ignore-discrepancy.dto.ts
```

#### Service: `verification-discrepancies.service.ts`

```typescript
import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  CourseType,
  RegistrationType,
  RegistrationStatus,
  DiscrepancyType,
  DiscrepancyStatus,
} from '@prisma/client';

@Injectable()
export class VerificationDiscrepanciesService {
  private readonly logger = new Logger(VerificationDiscrepanciesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async detectDiscrepancies(batchId: string): Promise<void> {
    this.logger.log(`Detecting discrepancies for batch ${batchId}`);

    const batch = await this.prisma.enrollmentBatch.findUnique({
      where: { id: batchId },
      include: { enrollments: true },
    });

    if (!batch) {
      throw new BadRequestException('Batch not found');
    }

    const { periodId, courseType, enrollments } = batch;

    // Get TMS registrations for this period and course type
    const registrationType =
      courseType === CourseType.PRE_THESIS
        ? RegistrationType.PRE_THESIS_APPLICATION
        : RegistrationType.THESIS_REGISTRATION;

    const registrations = await this.prisma.registration.findMany({
      where: {
        periodId,
        registrationType,
      },
      include: {
        student: true,
      },
    });

    this.logger.log(
      `Found ${enrollments.length} enrollments and ${registrations.length} registrations`,
    );

    // Convert to Maps for efficient lookup
    const edusoftStudents = new Map(
      enrollments.map((e) => [e.studentId, e]),
    );
    const tmsStudents = new Map(
      registrations.map((r) => [r.student.userId, r]),
    );

    const discrepanciesToCreate = [];

    // Case A: Students in EDUSoft but NOT in TMS
    for (const [studentId, enrollment] of edusoftStudents) {
      if (!tmsStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          studentId,
          studentName: enrollment.studentName,
          relatedEntityId: null,
          status: DiscrepancyStatus.PENDING,
        });
      }
    }

    // Case B: Students in TMS but NOT in EDUSoft
    for (const [studentId, registration] of tmsStudents) {
      if (!edusoftStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
          studentId,
          studentName: registration.student.fullName,
          relatedEntityId: registration.id,
          status: DiscrepancyStatus.PENDING,
        });

        // Auto-flag registration as NOT_ENROLLED_EDUSOFT
        await this.prisma.registration.update({
          where: { id: registration.id },
          data: {
            status: RegistrationStatus.NOT_ENROLLED_EDUSOFT,
            adminComment: 'Student not found in EDUSoft enrollment data',
          },
        });
      }
    }

    this.logger.log(`Found ${discrepanciesToCreate.length} discrepancies`);

    // Bulk create discrepancies (delete existing for this batch first)
    await this.prisma.$transaction([
      this.prisma.verificationDiscrepancy.deleteMany({ where: { batchId } }),
      this.prisma.verificationDiscrepancy.createMany({
        data: discrepanciesToCreate,
      }),
    ]);

    this.logger.log('Discrepancies created successfully');
  }

  async findAll(filters: {
    periodId?: string;
    courseType?: CourseType;
    status?: DiscrepancyStatus;
    discrepancyType?: DiscrepancyType;
  }) {
    return this.prisma.verificationDiscrepancy.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType,
        status: filters.status,
        discrepancyType: filters.discrepancyType,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        batch: {
          select: {
            id: true,
            fileName: true,
            uploadedAt: true,
          },
        },
        resolver: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }

  async getStatistics(periodId: string) {
    const [total, pending, inEdusoftNotTms, inTmsNotEdusoft] = await Promise.all([
      this.prisma.verificationDiscrepancy.count({
        where: { periodId },
      }),
      this.prisma.verificationDiscrepancy.count({
        where: { periodId, status: DiscrepancyStatus.PENDING },
      }),
      this.prisma.verificationDiscrepancy.count({
        where: {
          periodId,
          discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
        },
      }),
      this.prisma.verificationDiscrepancy.count({
        where: {
          periodId,
          discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
        },
      }),
    ]);

    return {
      total,
      pending,
      inEdusoftNotTms,
      inTmsNotEdusoft,
    };
  }

  async resolve(id: string, resolution: string, resolvedBy: string) {
    return this.prisma.verificationDiscrepancy.update({
      where: { id },
      data: {
        status: DiscrepancyStatus.RESOLVED,
        resolution,
        resolvedBy,
        resolvedAt: new Date(),
      },
    });
  }

  async ignore(id: string, resolvedBy: string) {
    return this.prisma.verificationDiscrepancy.update({
      where: { id },
      data: {
        status: DiscrepancyStatus.IGNORED,
        resolvedBy,
        resolvedAt: new Date(),
      },
    });
  }
}
```

#### Controller: `verification-discrepancies.controller.ts`

```typescript
import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole, User } from '@prisma/client';
import { VerificationDiscrepanciesService } from './verification-discrepancies.service';
import { FilterDiscrepanciesDto, ResolveDiscrepancyDto } from './dto';

@Controller('verification-discrepancies')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class VerificationDiscrepanciesController {
  constructor(
    private readonly verificationDiscrepanciesService: VerificationDiscrepanciesService,
  ) {}

  @Get()
  async getAll(@Query() filters: FilterDiscrepanciesDto) {
    return this.verificationDiscrepanciesService.findAll(filters);
  }

  @Get('statistics')
  async getStatistics(@Query('periodId') periodId: string) {
    return this.verificationDiscrepanciesService.getStatistics(periodId);
  }

  @Put(':id/resolve')
  async resolve(
    @Param('id') id: string,
    @Body() dto: ResolveDiscrepancyDto,
    @CurrentUser() user: User,
  ) {
    return this.verificationDiscrepanciesService.resolve(
      id,
      dto.resolution,
      user.id,
    );
  }

  @Put(':id/ignore')
  async ignore(@Param('id') id: string, @CurrentUser() user: User) {
    return this.verificationDiscrepanciesService.ignore(id, user.id);
  }
}
```

---

## Updated Modules

### 1. Thesis Module Updates

#### Add to `thesis.service.ts`:

```typescript
async createManual(
  dto: CreateManualThesisDto,
  instructorId: string,
): Promise<Thesis> {
  // 1. Validate student IDs
  const studentIds = [dto.student1Id, dto.student2Id].filter(Boolean);
  await this.validateStudentIds(studentIds);

  // 2. Create thesis
  const thesis = await this.prisma.thesis.create({
    data: {
      periodId: dto.periodId,
      instructorId,
      student1Id: dto.student1Id,
      student1Name: dto.student1Name,
      student2Id: dto.student2Id,
      student2Name: dto.student2Name,
      thesisTitle: dto.thesisTitle,
      goals: dto.goals,
      agreedRequirements: dto.agreedRequirements,
      extraInstructors: dto.extraInstructors || [],
      status: ThesisStatus.IN_PROGRESS,
    },
  });

  // 3. Auto-create Registration(s)
  const registrations = [];

  // Registration for student 1
  registrations.push({
    periodId: dto.periodId,
    studentId: dto.student1Id,
    thesisId: thesis.id,
    registrationType: RegistrationType.THESIS_REGISTRATION,
    status: RegistrationStatus.PENDING_VERIFICATION,
  });

  // Registration for student 2 (if exists)
  if (dto.student2Id) {
    registrations.push({
      periodId: dto.periodId,
      studentId: dto.student2Id,
      thesisId: thesis.id,
      registrationType: RegistrationType.THESIS_REGISTRATION,
      status: RegistrationStatus.PENDING_VERIFICATION,
    });
  }

  await this.prisma.registration.createMany({ data: registrations });

  return this.prisma.thesis.findUnique({
    where: { id: thesis.id },
    include: {
      registrations: true,
      instructor: {
        select: { id: true, fullName: true, email: true },
      },
    },
  });
}

async updateStudentContact(
  thesisId: string,
  studentId: string,
  dto: UpdateStudentContactDto,
): Promise<Thesis> {
  // 1. Find thesis and verify student
  const thesis = await this.prisma.thesis.findUnique({
    where: { id: thesisId },
  });

  if (!thesis) {
    throw new NotFoundException('Thesis not found');
  }

  // 2. Determine which student fields to update
  let updateData = {};

  if (thesis.student1Id === studentId) {
    updateData = {
      student1PersonalEmail: dto.personalEmail,
      student1Phone: dto.phone,
    };
  } else if (thesis.student2Id === studentId) {
    updateData = {
      student2PersonalEmail: dto.personalEmail,
      student2Phone: dto.phone,
    };
  } else {
    throw new ForbiddenException('You are not a member of this thesis');
  }

  // 3. Update thesis
  return this.prisma.thesis.update({
    where: { id: thesisId },
    data: updateData,
  });
}

private async validateStudentIds(studentIds: string[]): Promise<void> {
  for (const studentId of studentIds) {
    // Use student-id-parser to validate format
    const parsed = parseStudentId(studentId);
    if (!parsed.isValid) {
      throw new BadRequestException(
        `Invalid student ID format: ${studentId}. Expected format: DDMMPPYYYY (e.g., ITITCQ22001)`,
      );
    }

    // Check if student exists in system
    const user = await this.prisma.user.findUnique({
      where: { userId: studentId },
    });

    if (!user) {
      // Log warning but allow creation (student may register later)
      this.logger.warn(`Student ${studentId} not found in system`);
    }
  }
}
```

#### Add to `thesis.controller.ts`:

```typescript
@Post('create-manual')
@Roles(UserRole.INSTRUCTOR)
async createManual(
  @Body() dto: CreateManualThesisDto,
  @CurrentUser() user: User,
) {
  return this.thesisService.createManual(dto, user.id);
}

@Put(':id/student-contact')
@Roles(UserRole.STUDENT)
async updateStudentContact(
  @Param('id') thesisId: string,
  @Body() dto: UpdateStudentContactDto,
  @CurrentUser() user: User,
) {
  // Authorization check happens in service
  return this.thesisService.updateStudentContact(thesisId, user.userId, dto);
}
```

#### DTOs:

```typescript
// dto/create-manual-thesis.dto.ts
import { IsString, IsOptional, IsArray, IsNotEmpty } from 'class-validator';

export class CreateManualThesisDto {
  @IsString()
  @IsNotEmpty()
  periodId: string;

  @IsString()
  @IsNotEmpty()
  student1Id: string;

  @IsString()
  @IsNotEmpty()
  student1Name: string;

  @IsString()
  @IsOptional()
  student2Id?: string;

  @IsString()
  @IsOptional()
  student2Name?: string;

  @IsString()
  @IsNotEmpty()
  thesisTitle: string;

  @IsString()
  @IsNotEmpty()
  goals: string;

  @IsString()
  @IsOptional()
  agreedRequirements?: string;

  @IsArray()
  @IsOptional()
  extraInstructors?: any[];
}

// dto/update-student-contact.dto.ts
import { IsEmail, IsString, IsNotEmpty } from 'class-validator';

export class UpdateStudentContactDto {
  @IsEmail()
  @IsNotEmpty()
  personalEmail: string;

  @IsString()
  @IsNotEmpty()
  phone: string;
}
```

### 2. Registrations Module Updates

#### Update `registrations.service.ts`:

```typescript
async create(dto: CreateRegistrationDto, studentId: string): Promise<Registration> {
  // ... existing validation ...

  // NEW: Set registrationType based on topic presence
  const registrationType = dto.topicId
    ? RegistrationType.PRE_THESIS_APPLICATION
    : RegistrationType.THESIS_REGISTRATION;

  return this.prisma.registration.create({
    data: {
      ...dto,
      studentId,
      registrationType,
      status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
    },
  });
}

// Updated to filter by registrationType
async findAll(filters: FilterRegistrationsDto): Promise<Registration[]> {
  return this.prisma.registration.findMany({
    where: {
      periodId: filters.periodId,
      registrationType: filters.registrationType,
      status: filters.status,
      instructorId: filters.instructorId,
    },
    include: {
      student: true,
      topic: true,
      thesis: true,
      period: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}
```

#### Update DTO:

```typescript
// dto/filter-registrations.dto.ts
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { RegistrationType, RegistrationStatus } from '@prisma/client';

export class FilterRegistrationsDto {
  @IsString()
  @IsOptional()
  periodId?: string;

  @IsEnum(RegistrationType)
  @IsOptional()
  registrationType?: RegistrationType;

  @IsEnum(RegistrationStatus)
  @IsOptional()
  status?: RegistrationStatus;

  @IsString()
  @IsOptional()
  instructorId?: string;
}
```

### 3. Verification Module Updates

#### Update verification logic in `verification.service.ts`:

```typescript
async verifyRegistrations(periodId: string, courseType: CourseType): Promise<void> {
  this.logger.log(`Verifying registrations for period ${periodId}, course ${courseType}`);

  // Get latest enrollment batch for this period and course type
  const latestBatch = await this.prisma.enrollmentBatch.findFirst({
    where: {
      periodId,
      courseType,
      status: BatchStatus.COMPLETED,
    },
    orderBy: { uploadedAt: 'desc' },
    include: { enrollments: true },
  });

  if (!latestBatch) {
    throw new BadRequestException(
      `No enrollment data found for ${courseType} in this period`,
    );
  }

  // Get registrations to verify based on course type
  const registrationType =
    courseType === CourseType.PRE_THESIS
      ? RegistrationType.PRE_THESIS_APPLICATION
      : RegistrationType.THESIS_REGISTRATION;

  const registrations = await this.prisma.registration.findMany({
    where: {
      periodId,
      registrationType,
      status: RegistrationStatus.INSTRUCTOR_ACCEPTED,
    },
    include: { student: true },
  });

  this.logger.log(`Found ${registrations.length} registrations to verify`);

  // Verify each registration against enrollments
  for (const registration of registrations) {
    const enrollment = latestBatch.enrollments.find(
      (e) => e.studentId === registration.student.userId,
    );

    if (!enrollment) {
      // Student not in EDUSoft
      await this.prisma.registration.update({
        where: { id: registration.id },
        data: {
          status: RegistrationStatus.NOT_ENROLLED_EDUSOFT,
          adminComment: 'Student not found in EDUSoft enrollment data',
        },
      });
      this.logger.warn(
        `Student ${registration.student.userId} not found in EDUSoft`,
      );
    } else {
      // Verify credits (existing credit checker logic)
      const creditValidation = await this.creditChecker.verifyStudentCredits(
        registration.student.userId,
        enrollment.credits,
      );

      if (creditValidation.success) {
        await this.prisma.registration.update({
          where: { id: registration.id },
          data: {
            status: RegistrationStatus.VERIFIED,
            creditsVerified: enrollment.credits,
          },
        });
        this.logger.log(`Registration ${registration.id} verified`);

        // For PRE_THESIS, do NOT auto-create thesis
        // For THESIS, thesis already exists (created manually by instructor)

      } else {
        await this.prisma.registration.update({
          where: { id: registration.id },
          data: {
            status: RegistrationStatus.INVALID_CREDITS,
            creditsVerified: enrollment.credits,
            adminComment: creditValidation.message,
          },
        });
        this.logger.warn(
          `Registration ${registration.id} has invalid credits: ${creditValidation.message}`,
        );
      }
    }
  }

  this.logger.log('Verification completed');
}
```

---

## Authorization & Guards

### Thesis Authorization

```typescript
// In thesis.controller.ts

@Put(':id/student-contact')
@Roles(UserRole.STUDENT)
async updateStudentContact(
  @Param('id') thesisId: string,
  @Body() dto: UpdateStudentContactDto,
  @CurrentUser() user: User,
) {
  // Service validates that user is student1 or student2
  return this.thesisService.updateStudentContact(thesisId, user.userId, dto);
}
```

### Registration Authorization

Existing guards remain the same. Registration type filtering handled at service layer.

---

## MinIO Configuration

### Update MinIO Service Initialization

```typescript
// src/infra/minio/minio.service.ts

async onModuleInit() {
  const buckets = [
    'registration-forms',
    'thesis-transcripts',
    'thesis-reports',
    'verification-files',
    'enrollment-files', // NEW BUCKET
  ];

  for (const bucket of buckets) {
    const exists = await this.client.bucketExists(bucket);
    if (!exists) {
      await this.client.makeBucket(bucket, 'us-east-1');
      this.logger.log(`Created MinIO bucket: ${bucket}`);
    }
  }
}
```

---

## Migration Strategy

### Step 1: Create Migration

```bash
npx prisma migrate dev --name add_course_enrollment_tracking
```

**Migration will:**
1. Add new tables: CourseEnrollment, EnrollmentBatch, VerificationDiscrepancy
2. Add new enums: CourseType, BatchStatus, DiscrepancyType, DiscrepancyStatus, RegistrationType
3. Modify Registration: add thesisId, registrationType, make topicId optional
4. Modify Thesis: remove topicId, add student1/student2 contact fields
5. Update User relations
6. Update Period relations

### Step 2: Data Migration Script

Create script: `prisma/migrations/data-migration.ts`

```typescript
import { PrismaClient, RegistrationType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Set registrationType = PRE_THESIS_APPLICATION for existing registrations
  const result = await prisma.registration.updateMany({
    where: {
      registrationType: null,
    },
    data: {
      registrationType: RegistrationType.PRE_THESIS_APPLICATION,
    },
  });

  console.log(`Updated ${result.count} registrations with PRE_THESIS_APPLICATION type`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

Run: `ts-node prisma/migrations/data-migration.ts`

### Step 3: Update `app.module.ts`

```typescript
@Module({
  imports: [
    // ... existing modules ...
    CourseEnrollmentsModule, // ADD
    VerificationDiscrepanciesModule, // ADD
  ],
})
export class AppModule {}
```

---

## Testing Strategy

### Unit Tests

#### CourseEnrollmentsService

```typescript
describe('CourseEnrollmentsService', () => {
  it('should upload Excel and create batch', async () => {
    // Test Excel upload to MinIO
    // Test EnrollmentBatch creation
    // Test job queuing
  });

  it('should process Excel and create enrollments', async () => {
    // Test Excel parsing
    // Test CourseEnrollment creation
    // Test batch status update
  });

  it('should reject invalid Excel format', async () => {
    // Test validation
  });

  it('should handle concurrent uploads', async () => {
    // Test PROCESSING check
  });
});
```

#### VerificationDiscrepanciesService

```typescript
describe('VerificationDiscrepanciesService', () => {
  it('should detect student in EDUSoft not TMS', async () => {
    // Create enrollments without registrations
    // Run detection
    // Check discrepancies created
  });

  it('should detect student in TMS not EDUSoft', async () => {
    // Create registrations without enrollments
    // Run detection
    // Check discrepancies created
    // Check registration flagged
  });

  it('should resolve discrepancy', async () => {
    // Test resolution workflow
  });

  it('should ignore discrepancy', async () => {
    // Test ignore workflow
  });
});
```

#### ThesisService

```typescript
describe('ThesisService', () => {
  it('should create manual thesis with registrations', async () => {
    // Test thesis creation
    // Test auto-registration creation
  });

  it('should validate student ID format', async () => {
    // Test validation
  });

  it('should update student contact', async () => {
    // Test contact update
  });

  it('should reject unauthorized contact update', async () => {
    // Test authorization
  });
});
```

### Integration Tests

#### Pre-Thesis Flow

```typescript
describe('Pre-Thesis Flow (E2E)', () => {
  it('should complete full pre-thesis verification', async () => {
    // 1. Create topic
    // 2. Student applies (registrationType = PRE_THESIS_APPLICATION)
    // 3. Instructor accepts
    // 4. Admin uploads pre-thesis Excel
    // 5. System processes and verifies
    // 6. Check registration status
    // 7. Check discrepancies if any
  });
});
```

#### Thesis Flow

```typescript
describe('Thesis Flow (E2E)', () => {
  it('should complete full thesis verification', async () => {
    // 1. Instructor creates thesis manually
    // 2. Check registrations auto-created
    // 3. Admin uploads thesis Excel
    // 4. System processes and verifies
    // 5. Check registration status
    // 6. Student updates contact info
  });
});
```

#### Discrepancy Flow

```typescript
describe('Discrepancy Flow (E2E)', () => {
  it('should track and resolve discrepancies', async () => {
    // 1. Create enrollment without registration
    // 2. Upload Excel
    // 3. Check discrepancy created
    // 4. Admin resolves
    // 5. Check status updated
  });
});
```

---

## API Endpoints Reference

### Course Enrollments

```
POST   /course-enrollments/upload
       Body: { periodId, courseType }
       File: Excel file
       Auth: Admin only
       Description: Upload Excel file and start processing

GET    /course-enrollments/batches?periodId={id}&courseType={type}
       Auth: Admin only
       Description: List enrollment batches

GET    /course-enrollments?periodId={id}&courseType={type}&batchId={id}
       Auth: Admin only
       Description: List course enrollments

POST   /course-enrollments/batches/:id/reprocess
       Auth: Admin only
       Description: Reprocess a batch
```

### Verification Discrepancies

```
GET    /verification-discrepancies?periodId={id}&courseType={type}&status={status}
       Auth: Admin only
       Description: List discrepancies with filters

GET    /verification-discrepancies/statistics?periodId={id}
       Auth: Admin only
       Description: Get discrepancy statistics

PUT    /verification-discrepancies/:id/resolve
       Body: { resolution }
       Auth: Admin only
       Description: Mark discrepancy as resolved

PUT    /verification-discrepancies/:id/ignore
       Auth: Admin only
       Description: Mark discrepancy as ignored
```

### Thesis (New)

```
POST   /thesis/create-manual
       Body: { periodId, student1Id, student1Name, student2Id?, student2Name?, thesisTitle, goals, agreedRequirements?, extraInstructors? }
       Auth: Instructor only
       Description: Create thesis project manually

PUT    /thesis/:id/student-contact
       Body: { personalEmail, phone }
       Auth: Student only (must be member of thesis)
       Description: Update student contact info
```

### Registrations (Updated)

```
GET    /registrations?periodId={id}&registrationType={type}&status={status}
       Auth: Role-based
       Description: List registrations with type filter
```

---

**Document Version:** 1.0
**Last Updated:** January 23, 2026
**Status:** Ready for Implementation
