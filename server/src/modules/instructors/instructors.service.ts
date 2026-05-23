import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import type { Express } from 'express';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { PreRegisterInstructorDto } from './dto/pre-register-instructor.dto';
import { UpdateInstructorProfileDto } from './dto/update-instructor-profile.dto';
import { AdminUpdateInstructorDto } from './dto/admin-update-instructor.dto';
import { UserRole } from '@prisma/client';

@Injectable()
export class InstructorsService {
  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  /**
   * Admin pre-registers an instructor by email.
   * When they OAuth in, email match auto-links their account.
   */
  async preRegister(dto: PreRegisterInstructorDto) {
    // Check if email already exists
    const existingByEmail = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingByEmail) {
      throw new ConflictException(`Email "${dto.email}" is already registered`);
    }

    // Check if userId already exists
    const existingById = await this.prisma.user.findUnique({
      where: { userId: dto.userId },
    });
    if (existingById) {
      throw new ConflictException(
        `User ID "${dto.userId}" is already registered`,
      );
    }

    return this.prisma.user.create({
      data: {
        userId: dto.userId,
        fullName: dto.fullName,
        email: dto.email,
        role: UserRole.INSTRUCTOR,
        academicTitle: dto.academicTitle,
        authProvider: 'microsoft', // They'll sign in via OAuth
        isActive: true,
      },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        role: true,
        academicTitle: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  /**
   * Instructor updates their own profile (academic title, domains).
   */
  async updateProfile(instructorId: string, dto: UpdateInstructorProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: instructorId },
    });

    if (!user) {
      throw new NotFoundException('Instructor not found');
    }

    if (user.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException(
        'Only instructors can update their profile',
      );
    }

    // Update academic title
    if (dto.academicTitle !== undefined) {
      await this.prisma.user.update({
        where: { id: instructorId },
        data: { academicTitle: dto.academicTitle },
      });
    }

    // Update domain assignments
    if (dto.domainIds !== undefined) {
      // Validate all domain IDs exist
      const domains = await this.prisma.domain.findMany({
        where: { id: { in: dto.domainIds }, isActive: true },
      });

      if (domains.length !== dto.domainIds.length) {
        throw new BadRequestException('One or more domain IDs are invalid');
      }

      // Replace all domain assignments in a transaction
      await this.prisma.$transaction([
        this.prisma.instructorDomain.deleteMany({
          where: { instructorId },
        }),
        ...dto.domainIds.map((domainId) =>
          this.prisma.instructorDomain.create({
            data: { instructorId, domainId },
          }),
        ),
      ]);
    }

    return this.getProfile(instructorId);
  }

  /**
   * Get instructor profile with domains.
   */
  async getProfile(instructorId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: instructorId },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        role: true,
        academicTitle: true,
        isActive: true,
        instructorDomains: {
          include: {
            domain: {
              select: { id: true, name: true },
            },
          },
        },
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Instructor not found');
    }

    return {
      ...user,
      domains: user.instructorDomains.map((id) => id.domain),
    };
  }

  /**
   * Admin: list all instructors with domains and workload info.
   * When periodId is provided, workload counts (theses/reviews/councils) are
   * scoped to that period. Otherwise returns lifetime totals.
   */
  async findAll(periodId?: string, search?: string) {
    const countSelect = periodId
      ? {
          thesesAsInstructor: { where: { periodId } },
          reviewerAssignments: { where: { thesis: { periodId } } },
          councilMemberships: { where: { council: { periodId } } },
        }
      : {
          thesesAsInstructor: true,
          reviewerAssignments: true,
          councilMemberships: true,
        };

    const searchFilter = search?.trim()
      ? {
          OR: [
            {
              fullName: {
                contains: search.trim(),
                mode: 'insensitive' as const,
              },
            },
            {
              email: { contains: search.trim(), mode: 'insensitive' as const },
            },
          ],
        }
      : {};

    const instructors = await this.prisma.user.findMany({
      where: { role: UserRole.INSTRUCTOR, isActive: true, ...searchFilter },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        academicTitle: true,
        isActive: true,
        instructorDomains: {
          include: {
            domain: {
              select: { id: true, name: true },
            },
          },
        },
        _count: {
          select: countSelect,
        },
      },
      orderBy: { fullName: 'asc' },
    });

    return instructors.map((instructor) => ({
      ...instructor,
      domains: instructor.instructorDomains.map((id) => id.domain),
      instructorDomains: undefined,
    }));
  }

  /**
   * Admin updates an instructor's profile (fullName, email, academicTitle, domains).
   */
  async adminUpdateInstructor(
    instructorId: string,
    dto: AdminUpdateInstructorDto,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: instructorId },
    });

    if (!user) {
      throw new NotFoundException('Instructor not found');
    }

    if (user.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException('Target user is not an instructor');
    }

    // Check email uniqueness if changing email
    if (dto.email !== undefined && dto.email !== user.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });
      if (existing) {
        throw new ConflictException(
          `Email "${dto.email}" is already registered`,
        );
      }
    }

    // Validate domains if provided
    if (dto.domainIds !== undefined) {
      if (dto.domainIds.length > 0) {
        const domains = await this.prisma.domain.findMany({
          where: { id: { in: dto.domainIds }, isActive: true },
        });
        if (domains.length !== dto.domainIds.length) {
          throw new BadRequestException('One or more domain IDs are invalid');
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // Update user fields
      const userUpdate: Record<string, unknown> = {};
      if (dto.fullName !== undefined) userUpdate.fullName = dto.fullName;
      if (dto.email !== undefined) userUpdate.email = dto.email;
      if (dto.academicTitle !== undefined)
        userUpdate.academicTitle = dto.academicTitle;

      if (Object.keys(userUpdate).length > 0) {
        await tx.user.update({ where: { id: instructorId }, data: userUpdate });
      }

      // Replace domain assignments
      if (dto.domainIds !== undefined) {
        await tx.instructorDomain.deleteMany({ where: { instructorId } });
        if (dto.domainIds.length > 0) {
          await tx.instructorDomain.createMany({
            data: dto.domainIds.map((domainId) => ({ instructorId, domainId })),
          });
        }
      }
    });

    return this.getProfile(instructorId);
  }

  /**
   * Save instructor's default signature PNG to MinIO.
   */
  async saveSignature(
    instructorId: string,
    file: Express.Multer.File,
  ): Promise<void> {
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    const objectName = `instructors/${instructorId}/saved-signature.png`;
    await this.storageService.uploadFile(
      this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
      objectName,
      file.buffer,
      { 'Content-Type': 'image/png' },
    );
  }

  /**
   * Get instructor's saved signature as a Buffer.
   * Returns null if no saved signature exists.
   */
  async getSavedSignature(instructorId: string): Promise<Buffer | null> {
    const objectName = `instructors/${instructorId}/saved-signature.png`;
    try {
      return await this.storageService.downloadFile(
        this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
        objectName,
      );
    } catch {
      return null;
    }
  }

  /**
   * Delete instructor's saved signature from MinIO.
   */
  async deleteSavedSignature(instructorId: string): Promise<void> {
    const objectName = `instructors/${instructorId}/saved-signature.png`;
    try {
      await this.storageService.deleteFile(
        this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
        objectName,
      );
    } catch {
      // Ignore if file doesn't exist
    }
  }
}
