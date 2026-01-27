import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { ThesisFilterDto } from './dto/thesis-filter.dto';
import { CreateThesisDto } from './dto/create-thesis.dto';
import { UpdateThesisInfoDto } from './dto/update-thesis-info.dto';
import {
  ThesisStatus,
  SubmissionType,
  RegistrationStatus,
  RegistrationType,
  Thesis,
  UserRole,
} from '@prisma/client';
import { parseStudentId } from '../../shared/utils/student-id-parser';

@Injectable()
export class ThesisService {
  private readonly logger = new Logger(ThesisService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Get the current student's thesis (for verified registrations)
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async getMyThesis(userUuid: string, periodId?: string) {
    // Find thesis where student is either student1 or student2 (by UUID)
    const whereClause: any = {
      OR: [
        { student1Id: userUuid },
        { student2Id: userUuid },
      ],
    };

    // Filter by period if provided
    if (periodId) {
      whereClause.periodId = periodId;
    }

    const thesis = await this.prisma.thesis.findFirst({
      where: whereClause,
      include: {
        student1: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            major: true,
            program: true,
          },
        },
        student2: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            major: true,
            program: true,
          },
        },
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            phase1Deadline: true,
            phase2Deadline: true,
          },
        },
        registrations: {
          include: {
            student: true,
            topic: true,
          },
        },
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return thesis;
  }

  /**
   * Get thesis by ID
   */
  async getById(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        student1: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            major: true,
            program: true,
          },
        },
        student2: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            major: true,
            program: true,
          },
        },
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            phase1Deadline: true,
            phase2Deadline: true,
          },
        },
        registrations: {
          include: {
            student: true,
            topic: true,
          },
        },
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    return thesis;
  }

  /**
   * Create thesis (instructor-created)
   * Auto-creates Registration records for verification
   */
  async createThesis(
    dto: CreateThesisDto,
    instructorId: string,
  ): Promise<any> {
    // 1. Lookup students by their student ID strings to get UUIDs
    const studentUserIds = [dto.student1Id, dto.student2Id].filter(
      Boolean,
    ) as string[];
    this.logger.log(`Looking up students: ${studentUserIds.join(', ')}`);

    const studentMap = await this.lookupStudentsByUserId(studentUserIds);

    // Get student 1 data (required)
    const student1 = studentMap.get(dto.student1Id.toUpperCase());
    if (!student1) {
      throw new BadRequestException(`Student ${dto.student1Id} not found`);
    }

    // Get student 2 data (optional)
    const student2 = dto.student2Id
      ? studentMap.get(dto.student2Id.toUpperCase())
      : null;

    // 2. Create thesis with UUID references and denormalized fields
    const thesis = await this.prisma.thesis.create({
      data: {
        periodId: dto.periodId,
        instructorId,
        // UUID for FK (referential integrity)
        student1Id: student1.id,
        // Denormalized fields for display
        student1UserId: student1.userId,
        student1Name: dto.student1Name || student1.fullName,
        // Student 2 (optional)
        student2Id: student2?.id,
        student2UserId: student2?.userId,
        student2Name: dto.student2Name || student2?.fullName,
        // Project details
        thesisTitle: dto.thesisTitle,
        goals: dto.goals,
        agreedRequirements: dto.agreedRequirements,
        extraInstructors: dto.extraInstructors || [],
        status: ThesisStatus.IN_PROGRESS,
      },
    });

    // 3. Auto-create Registration(s) with UUID references
    const registrations = [];

    // Registration for student 1 (using UUID)
    registrations.push({
      periodId: dto.periodId,
      studentId: student1.id, // UUID - correct!
      thesisId: thesis.id,
      registrationType: RegistrationType.THESIS_REGISTRATION,
      status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
    });

    // Registration for student 2 (if exists, using UUID)
    if (student2) {
      registrations.push({
        periodId: dto.periodId,
        studentId: student2.id, // UUID - correct!
        thesisId: thesis.id,
        registrationType: RegistrationType.THESIS_REGISTRATION,
        status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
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

  /**
   * Update thesis information
   * Both students (members of the thesis) and the main instructor can update all thesis fields
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async updateThesisInfo(
    thesisId: string,
    userUuid: string,
    userRole: UserRole,
    dto: UpdateThesisInfoDto,
  ): Promise<any> {
    // 1. Find thesis with instructor info
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        instructor: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // 2. Check permissions - students or instructor of this thesis
    const isInstructor = thesis.instructorId === userUuid;
    const isStudent1 = thesis.student1Id === userUuid;
    const isStudent2 = thesis.student2Id === userUuid;
    const isThesisMember = isInstructor || isStudent1 || isStudent2;

    if (!isThesisMember) {
      throw new ForbiddenException('You can only update theses you are a member of');
    }

    // 3. Build update data - all members can update all fields
    const updateData: any = {};

    // Thesis details (all members can update)
    if (dto.thesisTitle !== undefined) updateData.thesisTitle = dto.thesisTitle;
    if (dto.goals !== undefined) updateData.goals = dto.goals;
    if (dto.agreedRequirements !== undefined) updateData.agreedRequirements = dto.agreedRequirements;
    if (dto.notes !== undefined) updateData.notes = dto.notes;
    if (dto.extraInstructors !== undefined) updateData.extraInstructors = dto.extraInstructors;

    // Student contact info (all members can update)
    if (dto.student1PersonalEmail !== undefined) updateData.student1PersonalEmail = dto.student1PersonalEmail;
    if (dto.student1Phone !== undefined) updateData.student1Phone = dto.student1Phone;
    if (dto.student2PersonalEmail !== undefined) updateData.student2PersonalEmail = dto.student2PersonalEmail;
    if (dto.student2Phone !== undefined) updateData.student2Phone = dto.student2Phone;

    // 4. Validate that there's something to update
    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('No valid fields to update');
    }

    // 5. Update thesis
    return this.prisma.thesis.update({
      where: { id: thesisId },
      data: updateData,
    });
  }

  /**
   * Lookup students by their student ID strings (userId field)
   * Returns User objects with UUID (id) and userId for denormalization
   * Format: ITMMPPBBXXX (e.g., ITCSIU22999)
   */
  private async lookupStudentsByUserId(
    studentUserIds: string[],
  ): Promise<Map<string, { id: string; userId: string; fullName: string }>> {
    const studentMap = new Map<
      string,
      { id: string; userId: string; fullName: string }
    >();

    for (const studentUserId of studentUserIds) {
      const normalizedUserId = studentUserId.toUpperCase();

      const user = await this.prisma.user.findUnique({
        where: { userId: normalizedUserId },
        select: { id: true, userId: true, fullName: true },
      });

      if (!user) {
        throw new BadRequestException(
          `Student ${studentUserId} not found in system. Students must have an account before thesis creation.`,
        );
      }

      studentMap.set(normalizedUserId, user);
    }

    return studentMap;
  }

  /**
   * Create a submission (report or repository)
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async createSubmission(
    thesisId: string,
    userUuid: string,
    dto: CreateSubmissionDto,
    file?: Express.Multer.File,
  ) {
    // Get thesis and verify ownership
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        period: true,
        student1: true,
        student2: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Check if student is either student1 or student2 (by UUID)
    const isStudent1 = thesis.student1Id === userUuid;
    const isStudent2 = thesis.student2Id === userUuid;

    if (!isStudent1 && !isStudent2) {
      throw new ForbiddenException('You can only submit to your own thesis');
    }

    // Validate phase based on current thesis status
    if (dto.phase === 1 && thesis.status !== ThesisStatus.IN_PROGRESS) {
      throw new BadRequestException(
        'Phase 1 submissions are only allowed when thesis is IN_PROGRESS',
      );
    }

    if (dto.phase === 2 && thesis.status !== ThesisStatus.PHASE1_SUBMITTED) {
      throw new BadRequestException(
        'Phase 2 submissions are only allowed after Phase 1 is submitted',
      );
    }

    // Check deadline using period
    const semester = thesis.period;
    if (semester) {
      const deadline =
        dto.phase === 1 ? semester.phase1Deadline : semester.phase2Deadline;
      if (deadline && new Date() > new Date(deadline)) {
        throw new BadRequestException(`Phase ${dto.phase} deadline has passed`);
      }
    }

    // Validate submission data
    if (dto.type === SubmissionType.REPORT && !file) {
      throw new BadRequestException('File is required for REPORT submission');
    }

    if (dto.type === SubmissionType.REPOSITORY && !dto.repositoryUrl) {
      throw new BadRequestException(
        'Repository URL is required for REPOSITORY submission',
      );
    }

    // Create submission
    const submissionData: any = {
      thesisId,
      type: dto.type,
      phase: dto.phase,
      description: dto.description,
    };

    if (dto.type === SubmissionType.REPORT && file) {
      submissionData.fileName = file.originalname;
      submissionData.filePath = file.path;
      submissionData.fileSize = file.size;
      submissionData.mimeType = file.mimetype;
    } else if (dto.type === SubmissionType.REPOSITORY) {
      submissionData.repositoryUrl = dto.repositoryUrl;
      submissionData.repositoryName = dto.repositoryName;
    }

    const submission = await this.prisma.thesisSubmission.create({
      data: submissionData,
    });

    // Check if this is a REPORT submission and update thesis status
    if (dto.type === SubmissionType.REPORT) {
      await this.updateThesisStatusAfterSubmission(thesisId, dto.phase);
    }

    return submission;
  }

  /**
   * Update thesis status after a report submission
   */
  private async updateThesisStatusAfterSubmission(
    thesisId: string,
    phase: number,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
    });

    if (!thesis) return;

    if (phase === 1 && thesis.status === ThesisStatus.IN_PROGRESS) {
      await this.prisma.thesis.update({
        where: { id: thesisId },
        data: {
          status: ThesisStatus.PHASE1_SUBMITTED,
          phase1SubmittedAt: new Date(),
        },
      });
    } else if (phase === 2 && thesis.status === ThesisStatus.PHASE1_SUBMITTED) {
      await this.prisma.thesis.update({
        where: { id: thesisId },
        data: {
          status: ThesisStatus.PHASE2_SUBMITTED,
          phase2SubmittedAt: new Date(),
        },
      });
    }
  }

  /**
   * Get all submissions for a thesis
   */
  async getSubmissions(thesisId: string, phase?: number) {
    const whereClause: any = { thesisId };
    if (phase) {
      whereClause.phase = phase;
    }

    return this.prisma.thesisSubmission.findMany({
      where: whereClause,
      orderBy: { submittedAt: 'desc' },
    });
  }

  /**
   * Delete a submission (before deadline)
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async deleteSubmission(
    thesisId: string,
    submissionId: string,
    userUuid: string,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        period: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Check if student is either student1 or student2 (by UUID)
    const isStudent1 = thesis.student1Id === userUuid;
    const isStudent2 = thesis.student2Id === userUuid;

    if (!isStudent1 && !isStudent2) {
      throw new ForbiddenException(
        'You can only delete submissions from your own thesis',
      );
    }

    const submission = await this.prisma.thesisSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.thesisId !== thesisId) {
      throw new ForbiddenException('Submission does not belong to this thesis');
    }

    // Check deadline
    const semester = thesis.period;
    if (semester) {
      const deadline =
        submission.phase === 1
          ? semester.phase1Deadline
          : semester.phase2Deadline;
      if (deadline && new Date() > new Date(deadline)) {
        throw new BadRequestException(
          'Cannot delete submission after deadline',
        );
      }
    }

    await this.prisma.thesisSubmission.delete({
      where: { id: submissionId },
    });

    return { message: 'Submission deleted successfully' };
  }


  /**
   * Get all theses for instructor's students
   */
  async getInstructorStudents(
    instructorId: string,
    filterDto?: ThesisFilterDto,
  ) {
    // NEW SCHEMA: Filter by instructor directly
    const whereClause: any = {
      instructorId,
    };

    if (filterDto?.periodId) {
      whereClause.periodId = filterDto.periodId;
    }

    if (filterDto?.status) {
      whereClause.status = filterDto.status;
    }

    return this.prisma.thesis.findMany({
      where: whereClause,
      include: {
        student1: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            major: true,
            program: true,
          },
        },
        student2: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            major: true,
            program: true,
          },
        },
        instructor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        registrations: {
          include: {
            student: true,
            topic: true,
          },
        },
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get all theses for admin (with pagination)
   */
  async getAllTheses(filterDto?: ThesisFilterDto) {
    const whereClause: any = {};

    // NEW SCHEMA: Filter by period directly
    if (filterDto?.periodId) {
      whereClause.periodId = filterDto.periodId;
    }

    if (filterDto?.status) {
      whereClause.status = filterDto.status;
    }

    if (filterDto?.search) {
      whereClause.OR = [
        {
          student1: {
            fullName: { contains: filterDto.search, mode: 'insensitive' },
          },
        },
        {
          student2: {
            fullName: { contains: filterDto.search, mode: 'insensitive' },
          },
        },
        {
          thesisTitle: { contains: filterDto.search, mode: 'insensitive' },
        },
      ];
    }

    const [theses, total] = await Promise.all([
      this.prisma.thesis.findMany({
        where: whereClause,
        skip: filterDto?.skip,
        take: filterDto?.limit,
        include: {
          student1: {
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
              major: true,
              program: true,
            },
          },
          student2: {
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
              major: true,
              program: true,
            },
          },
          instructor: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          period: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
          registrations: {
            include: {
              student: true,
              topic: true,
            },
          },
          submissions: {
            orderBy: { submittedAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.thesis.count({ where: whereClause }),
    ]);

    return {
      data: theses,
      meta: {
        total,
        page: filterDto?.page || 1,
        limit: filterDto?.limit || 10,
        totalPages: Math.ceil(total / (filterDto?.limit || 10)),
      },
    };
  }

  /**
   * Mark thesis as completed (admin only)
   */
  async markCompleted(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.status === ThesisStatus.COMPLETED) {
      throw new BadRequestException('Thesis is already completed');
    }

    return this.prisma.thesis.update({
      where: { id: thesisId },
      data: {
        status: ThesisStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
  }

  /**
   * Get thesis statistics for a semester
   */
  async getStats(periodId: string) {
    // NEW SCHEMA: Filter by periodId directly
    const whereClause = {
      periodId,
    };

    const [total, inProgress, phase1Submitted, phase2Submitted, completed] =
      await Promise.all([
        this.prisma.thesis.count({ where: whereClause }),
        this.prisma.thesis.count({
          where: { ...whereClause, status: ThesisStatus.IN_PROGRESS },
        }),
        this.prisma.thesis.count({
          where: { ...whereClause, status: ThesisStatus.PHASE1_SUBMITTED },
        }),
        this.prisma.thesis.count({
          where: { ...whereClause, status: ThesisStatus.PHASE2_SUBMITTED },
        }),
        this.prisma.thesis.count({
          where: { ...whereClause, status: ThesisStatus.COMPLETED },
        }),
      ]);

    return {
      total,
      inProgress,
      phase1Submitted,
      phase2Submitted,
      completed,
    };
  }

  /**
   * Create thesis for a verified registration (called after verification)
   * CRITICAL: Only creates thesis for THESIS_REGISTRATION type
   */
  async createThesisForRegistration(
    registrationId: string,
  ): Promise<Thesis | null> {
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        student: true,
        topic: {
          include: {
            instructor: true,
            periodRef: true,
          },
        },
      },
    });

    if (!registration) {
      throw new NotFoundException(`Registration ${registrationId} not found`);
    }

    // CRITICAL: Don't create thesis for PRE_THESIS_APPLICATION
    if (
      registration.registrationType === RegistrationType.PRE_THESIS_APPLICATION
    ) {
      this.logger.warn(
        `Skipping thesis creation for PRE_THESIS_APPLICATION registration ${registrationId}`,
      );
      return null;
    }

    // Check if thesis already exists (idempotency)
    const existingThesis = await this.prisma.thesis.findFirst({
      where: {
        registrations: {
          some: {
            id: registrationId,
          },
        },
      },
    });

    if (existingThesis) {
      this.logger.log(
        `Thesis already exists for registration ${registrationId}`,
      );
      return existingThesis;
    }

    // For THESIS_REGISTRATION, thesis should already exist (created manually)
    // This path should rarely execute
    this.logger.log(`Creating thesis for registration ${registrationId}`);

    // Since thesis might not exist yet, create it with data from registration
    // Registration.studentId is already a UUID (User.id)
    const thesis = await this.prisma.thesis.create({
      data: {
        periodId: registration.topic.periodId,
        instructorId: registration.topic.instructorId,
        // UUID for FK
        student1Id: registration.studentId,
        // Denormalized fields
        student1UserId: registration.student.userId,
        student1Name: registration.student.fullName,
        thesisTitle: registration.thesisTitle,
        goals: registration.thesisGoals,
        agreedRequirements: registration.thesisRequirements,
        status: ThesisStatus.IN_PROGRESS,
      },
      include: {
        registrations: true,
        instructor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    // Link the registration to this thesis
    await this.prisma.registration.update({
      where: { id: registrationId },
      data: { thesisId: thesis.id },
    });

    return thesis;
  }
}
