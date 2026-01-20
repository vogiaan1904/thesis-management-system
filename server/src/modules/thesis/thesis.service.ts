import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { UpdateThesisDto } from './dto/update-thesis.dto';
import { ThesisFilterDto } from './dto/thesis-filter.dto';
import {
  ThesisStatus,
  SubmissionType,
  RegistrationStatus,
} from '@prisma/client';

@Injectable()
export class ThesisService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get the current student's thesis (for verified registrations)
   */
  async getMyThesis(studentId: string, periodId?: string) {
    const whereClause: any = {
      registration: {
        studentId,
        status: RegistrationStatus.VERIFIED,
      },
    };

    // Filter by semester if provided
    if (periodId) {
      whereClause.registration.topic = { periodId };
    }

    const thesis = await this.prisma.thesis.findFirst({
      where: whereClause,
      include: {
        registration: {
          include: {
            student: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
                major: true,
                program: true,
              },
            },
            topic: {
              include: {
                instructor: {
                  select: {
                    id: true,
                    userId: true,
                    fullName: true,
                    email: true,
                    
                  },
                },
                periodRef: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    status: true,
                    phase1Deadline: true,
                    phase2Deadline: true,
                  },
                },
              },
            },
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
        registration: {
          include: {
            student: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
                major: true,
                program: true,
              },
            },
            topic: {
              include: {
                instructor: {
                  select: {
                    id: true,
                    userId: true,
                    fullName: true,
                    email: true,
                    
                  },
                },
                periodRef: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    status: true,
                    phase1Deadline: true,
                    phase2Deadline: true,
                  },
                },
              },
            },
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
   * Create a submission (report or repository)
   */
  async createSubmission(
    thesisId: string,
    studentId: string,
    dto: CreateSubmissionDto,
    file?: Express.Multer.File,
  ) {
    // Get thesis and verify ownership
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        registration: {
          include: {
            topic: {
              include: {
                periodRef: true,
              },
            },
          },
        },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.registration.studentId !== studentId) {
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

    // Check deadline
    const semester = thesis.registration.topic.periodRef;
    if (semester) {
      const deadline =
        dto.phase === 1 ? semester.phase1Deadline : semester.phase2Deadline;
      if (deadline && new Date() > new Date(deadline)) {
        throw new BadRequestException(
          `Phase ${dto.phase} deadline has passed`,
        );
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
   */
  async deleteSubmission(
    thesisId: string,
    submissionId: string,
    studentId: string,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        registration: {
          include: {
            topic: {
              include: {
                periodRef: true,
              },
            },
          },
        },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.registration.studentId !== studentId) {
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
    const semester = thesis.registration.topic.periodRef;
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
   * Update thesis notes/title
   */
  async updateThesis(thesisId: string, studentId: string, dto: UpdateThesisDto) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { registration: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.registration.studentId !== studentId) {
      throw new ForbiddenException('You can only update your own thesis');
    }

    return this.prisma.thesis.update({
      where: { id: thesisId },
      data: dto,
    });
  }

  /**
   * Get all theses for instructor's students
   */
  async getInstructorStudents(instructorId: string, filterDto?: ThesisFilterDto) {
    const whereClause: any = {
      registration: {
        topic: {
          instructorId,
        },
      },
    };

    if (filterDto?.periodId) {
      whereClause.registration.topic.periodId = filterDto.periodId;
    }

    if (filterDto?.status) {
      whereClause.status = filterDto.status;
    }

    return this.prisma.thesis.findMany({
      where: whereClause,
      include: {
        registration: {
          include: {
            student: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
                major: true,
                program: true,
              },
            },
            topic: {
              select: {
                id: true,
                topicCode: true,
                titleVn: true,
                titleEn: true,
              },
            },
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

    if (filterDto?.periodId) {
      whereClause.registration = {
        topic: {
          periodId: filterDto.periodId,
        },
      };
    }

    if (filterDto?.status) {
      whereClause.status = filterDto.status;
    }

    if (filterDto?.search) {
      whereClause.OR = [
        {
          registration: {
            student: {
              fullName: { contains: filterDto.search, mode: 'insensitive' },
            },
          },
        },
        {
          registration: {
            topic: {
              titleVn: { contains: filterDto.search, mode: 'insensitive' },
            },
          },
        },
      ];
    }

    const [theses, total] = await Promise.all([
      this.prisma.thesis.findMany({
        where: whereClause,
        skip: filterDto?.skip,
        take: filterDto?.limit,
        include: {
          registration: {
            include: {
              student: {
                select: {
                  id: true,
                  userId: true,
                  fullName: true,
                  email: true,
                  major: true,
                  program: true,
                },
              },
              topic: {
                include: {
                  instructor: {
                    select: {
                      id: true,
                      fullName: true,
                      email: true,
                    },
                  },
                },
              },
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
    const whereClause = {
      registration: {
        topic: {
          periodId,
        },
      },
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
   */
  async createThesisForRegistration(registrationId: string) {
    // Check if thesis already exists
    const existing = await this.prisma.thesis.findUnique({
      where: { registrationId },
    });

    if (existing) {
      return existing;
    }

    // Fetch registration to copy thesis project details
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      select: {
        thesisTitle: true,
        thesisGoals: true,
        thesisRequirements: true,
        teamMember2Id: true,
        teamMember2Name: true,
      },
    });

    return this.prisma.thesis.create({
      data: {
        registrationId,
        status: ThesisStatus.IN_PROGRESS,
        // Copy thesis project details from registration
        thesisTitle: registration?.thesisTitle,
        goals: registration?.thesisGoals,
        agreedRequirements: registration?.thesisRequirements,
        teamMemberId: registration?.teamMember2Id,
        teamMemberName: registration?.teamMember2Name,
      },
    });
  }
}

