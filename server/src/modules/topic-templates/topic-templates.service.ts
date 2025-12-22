import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTemplateDto, UpdateTemplateDto, CloneTemplateDto, CloneBulkDto } from './dto';
import { TopicType } from '@prisma/client';

@Injectable()
export class TopicTemplatesService {
  constructor(private prisma: PrismaService) {}

  async create(instructorId: string, dto: CreateTemplateDto) {
    return this.prisma.topicTemplate.create({
      data: {
        titleVn: dto.titleVn,
        titleEn: dto.titleEn,
        description: dto.description,
        topicType: dto.topicType,
        phase1Requirements: dto.phase1Requirements,
        phase2Requirements: dto.phase2Requirements,
        prerequisites: dto.prerequisites,
        references: dto.references as any,
        programTypes: dto.programTypes,
        department: dto.department,
        defaultMaxStudents: dto.defaultMaxStudents ?? 1,
        instructorId,
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            department: true,
          },
        },
        _count: {
          select: {
            derivedTopics: true,
          },
        },
      },
    });
  }

  async findAllByInstructor(instructorId: string, includeInactive = false) {
    return this.prisma.topicTemplate.findMany({
      where: {
        instructorId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            department: true,
          },
        },
        _count: {
          select: {
            derivedTopics: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const template = await this.prisma.topicTemplate.findUnique({
      where: { id },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            department: true,
          },
        },
        _count: {
          select: {
            derivedTopics: true,
          },
        },
      },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }

    return template;
  }

  async update(id: string, instructorId: string, dto: UpdateTemplateDto) {
    const template = await this.findOne(id);

    if (template.instructorId !== instructorId) {
      throw new ForbiddenException('You can only update your own templates');
    }

    return this.prisma.topicTemplate.update({
      where: { id },
      data: {
        ...dto,
        references: dto.references as any,
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            department: true,
          },
        },
        _count: {
          select: {
            derivedTopics: true,
          },
        },
      },
    });
  }

  async delete(id: string, instructorId: string) {
    const template = await this.findOne(id);

    if (template.instructorId !== instructorId) {
      throw new ForbiddenException('You can only delete your own templates');
    }

    // Check if there are derived topics
    if (template._count.derivedTopics > 0) {
      // Soft delete - just mark as inactive
      await this.prisma.topicTemplate.update({
        where: { id },
        data: { isActive: false },
      });
      return { message: 'Template deactivated (has derived topics)' };
    }

    await this.prisma.topicTemplate.delete({
      where: { id },
    });

    return { message: 'Template deleted successfully' };
  }

  async cloneToSemester(
    templateId: string,
    instructorId: string,
    dto: CloneTemplateDto,
  ) {
    const template = await this.findOne(templateId);

    if (template.instructorId !== instructorId) {
      throw new ForbiddenException('You can only clone your own templates');
    }

    // Validate semester exists and is in PLANNING status
    const semester = await this.prisma.semester.findUnique({
      where: { id: dto.semesterId },
    });

    if (!semester) {
      throw new NotFoundException('Semester not found');
    }

    if (semester.status !== 'PLANNING') {
      throw new BadRequestException(
        `Cannot add topics to semester in ${semester.status} status. ` +
        'Topics can only be added during PLANNING phase.',
      );
    }

    // Generate topic code
    const topicCode = dto.topicCode || await this.generateTopicCode(semester.code, template.topicType);

    // Create topic from template
    return this.prisma.topic.create({
      data: {
        topicCode,
        semester: semester.code, // Legacy field
        semesterId: semester.id,
        templateId: template.id,
        instructorId,
        topicType: template.topicType,
        titleVn: template.titleVn,
        titleEn: template.titleEn,
        description: template.description,
        phase1Requirements: template.phase1Requirements,
        phase2Requirements: template.phase2Requirements,
        prerequisites: template.prerequisites,
        references: template.references,
        programTypes: template.programTypes,
        department: template.department,
        maxStudents: dto.maxStudents ?? template.defaultMaxStudents,
        currentStudents: 0,
        status: 'ACTIVE',
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            department: true,
          },
        },
        semesterRef: true,
        template: {
          select: {
            id: true,
            titleVn: true,
          },
        },
      },
    });
  }

  async cloneBulkTopics(instructorId: string, dto: CloneBulkDto) {
    // Validate semester
    const semester = await this.prisma.semester.findUnique({
      where: { id: dto.targetSemesterId },
    });

    if (!semester) {
      throw new NotFoundException('Target semester not found');
    }

    if (semester.status !== 'PLANNING') {
      throw new BadRequestException(
        `Cannot add topics to semester in ${semester.status} status`,
      );
    }

    // Get source topics
    const sourceTopics = await this.prisma.topic.findMany({
      where: {
        id: { in: dto.sourceTopicIds },
        instructorId, // Can only clone own topics
      },
    });

    if (sourceTopics.length === 0) {
      throw new BadRequestException('No valid source topics found');
    }

    const clonedTopics = [];

    for (const source of sourceTopics) {
      const topicCode = await this.generateTopicCode(semester.code, source.topicType);

      const cloned = await this.prisma.topic.create({
        data: {
          topicCode,
          semester: semester.code,
          semesterId: semester.id,
          templateId: source.templateId,
          instructorId,
          topicType: source.topicType,
          titleVn: source.titleVn,
          titleEn: source.titleEn,
          description: source.description,
          phase1Requirements: source.phase1Requirements,
          phase2Requirements: source.phase2Requirements,
          prerequisites: source.prerequisites,
          references: source.references,
          programTypes: source.programTypes,
          department: source.department,
          maxStudents: source.maxStudents,
          currentStudents: 0,
          status: 'ACTIVE',
        },
        include: {
          instructor: {
            select: {
              id: true,
              userId: true,
              fullName: true,
            },
          },
          semesterRef: true,
        },
      });

      clonedTopics.push(cloned);
    }

    return {
      cloned: clonedTopics.length,
      topics: clonedTopics,
    };
  }

  private async generateTopicCode(semesterCode: string, topicType: TopicType): Promise<string> {
    // Get the count of topics with same semester and type
    const count = await this.prisma.topic.count({
      where: {
        semester: semesterCode,
        topicType,
      },
    });

    // Format: HK251-DCLV-001
    const number = String(count + 1).padStart(3, '0');
    return `${semesterCode}-${topicType}-${number}`;
  }
}

