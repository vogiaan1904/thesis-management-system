import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  CreateTemplateDto,
  UpdateTemplateDto,
  CloneTemplateDto,
  CloneBulkDto,
} from './dto';
import { TopicType, Prisma } from '@prisma/client';

@Injectable()
export class PreThesisTopicTemplatesService {
  constructor(private prisma: PrismaService) {}

  async create(instructorId: string, dto: CreateTemplateDto) {
    const { domainIds, ...restDto } = dto;

    // Validate domain IDs if provided
    if (domainIds?.length) {
      const validDomains = await this.prisma.domain.findMany({
        where: { id: { in: domainIds }, isActive: true },
        select: { id: true },
      });
      if (validDomains.length !== domainIds.length) {
        throw new BadRequestException(
          'One or more domain IDs are invalid or inactive',
        );
      }
    }

    const template = await this.prisma.preThesisTopicTemplate.create({
      data: {
        title: restDto.title,
        description: restDto.description,
        topicType: restDto.topicType,
        phase1Requirements: restDto.phase1Requirements,
        phase2Requirements: restDto.phase2Requirements,
        prerequisites: restDto.prerequisites,
        references: restDto.references as unknown as Prisma.InputJsonValue,
        extraInstructors:
          restDto.extraInstructors as unknown as Prisma.InputJsonValue,
        defaultMaxStudents: restDto.defaultMaxStudents ?? 1,
        instructorId,
        ...(domainIds?.length && {
          domains: {
            create: domainIds.map((domainId) => ({ domainId })),
          },
        }),
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        _count: {
          select: {
            derivedTopics: true,
          },
        },
      },
    });

    return {
      ...template,
      domains: template.domains.map((d) => d.domain),
    };
  }

  async findAllByInstructor(instructorId: string, includeInactive = false) {
    const templates = await this.prisma.preThesisTopicTemplate.findMany({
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
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        _count: {
          select: {
            derivedTopics: true,
          },
        },
      },
    });

    return templates.map((t) => ({
      ...t,
      domains: t.domains.map((d) => d.domain),
    }));
  }

  async findOne(id: string) {
    const template = await this.prisma.preThesisTopicTemplate.findUnique({
      where: { id },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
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

    return {
      ...template,
      domains: template.domains.map((d) => d.domain),
    };
  }

  async update(id: string, instructorId: string, dto: UpdateTemplateDto) {
    const template = await this.findOne(id);

    if (template.instructorId !== instructorId) {
      throw new ForbiddenException('You can only update your own templates');
    }

    // Extract fields that need special handling
    const { extraInstructors, references, domainIds, ...restDto } = dto;

    // Validate domain IDs if provided
    if (domainIds !== undefined && domainIds.length > 0) {
      const validDomains = await this.prisma.domain.findMany({
        where: { id: { in: domainIds }, isActive: true },
        select: { id: true },
      });
      if (validDomains.length !== domainIds.length) {
        throw new BadRequestException(
          'One or more domain IDs are invalid or inactive',
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Replace domains if provided
      if (domainIds !== undefined) {
        await tx.preThesisTopicTemplateDomain.deleteMany({
          where: { templateId: id },
        });
        if (domainIds.length > 0) {
          await tx.preThesisTopicTemplateDomain.createMany({
            data: domainIds.map((domainId) => ({ templateId: id, domainId })),
          });
        }
      }

      return tx.preThesisTopicTemplate.update({
        where: { id },
        data: {
          ...restDto,
          ...(references !== undefined && {
            references: references as unknown as Prisma.InputJsonValue,
          }),
          ...(extraInstructors !== undefined && {
            extraInstructors:
              extraInstructors as unknown as Prisma.InputJsonValue,
          }),
        },
        include: {
          instructor: {
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
            },
          },
          domains: {
            include: { domain: { select: { id: true, name: true } } },
          },
          _count: {
            select: {
              derivedTopics: true,
            },
          },
        },
      });
    });

    return {
      ...updated,
      domains: updated.domains.map((d) => d.domain),
    };
  }

  async delete(id: string, instructorId: string) {
    const template = await this.findOne(id);

    if (template.instructorId !== instructorId) {
      throw new ForbiddenException('You can only delete your own templates');
    }

    // Check if there are derived topics
    if (template._count.derivedTopics > 0) {
      // Soft delete - just mark as inactive
      await this.prisma.preThesisTopicTemplate.update({
        where: { id },
        data: { isActive: false },
      });
      return { message: 'Template deactivated (has derived topics)' };
    }

    await this.prisma.preThesisTopicTemplate.delete({
      where: { id },
    });

    return { message: 'Template deleted successfully' };
  }

  async cloneToPeriod(
    templateId: string,
    instructorId: string,
    dto: CloneTemplateDto,
  ) {
    const template = await this.findOne(templateId);

    if (template.instructorId !== instructorId) {
      throw new ForbiddenException('You can only clone your own templates');
    }

    // Validate period exists and is in PLANNING status
    const period = await this.prisma.period.findUnique({
      where: { id: dto.periodId },
    });

    if (!period) {
      throw new NotFoundException('Period not found');
    }

    if (period.status !== 'PLANNING') {
      throw new BadRequestException(
        `Cannot add topics to period in ${period.status} status. ` +
          'Topics can only be added during PLANNING phase.',
      );
    }

    // Generate topic code
    const topicCode =
      dto.topicCode ||
      (await this.generateTopicCode(period.code, template.topicType));

    // Get template domain IDs to copy
    const templateDomains =
      await this.prisma.preThesisTopicTemplateDomain.findMany({
        where: { templateId: template.id },
        select: { domainId: true },
      });

    // Create pre-thesis topic from template with domains
    const topic = await this.prisma.preThesisTopic.create({
      data: {
        topicCode,
        periodId: period.id,
        templateId: template.id,
        instructorId,
        topicType: template.topicType,
        title: template.title,
        description: template.description,
        phase1Requirements: template.phase1Requirements,
        phase2Requirements: template.phase2Requirements,
        prerequisites: template.prerequisites,
        references: template.references,
        extraInstructors: template.extraInstructors, // CRITICAL: Copy extraInstructors from template
        maxStudents: dto.maxStudents ?? template.defaultMaxStudents,
        currentStudents: 0,
        status: 'ACTIVE',
        ...(templateDomains.length > 0 && {
          domains: {
            create: templateDomains.map((d) => ({ domainId: d.domainId })),
          },
        }),
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        period: true,
        template: {
          select: {
            id: true,
            title: true,
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
      },
    });

    return {
      ...topic,
      domains: topic.domains.map((d) => d.domain),
    };
  }

  async cloneBulkTopics(instructorId: string, dto: CloneBulkDto) {
    // Validate period
    const period = await this.prisma.period.findUnique({
      where: { id: dto.targetPeriodId },
    });

    if (!period) {
      throw new NotFoundException('Target period not found');
    }

    if (period.status !== 'PLANNING') {
      throw new BadRequestException(
        `Cannot add topics to period in ${period.status} status`,
      );
    }

    // Get source topics with domains
    const sourceTopics = await this.prisma.preThesisTopic.findMany({
      where: {
        id: { in: dto.sourceTopicIds },
        instructorId, // Can only clone own topics
      },
      include: {
        domains: { select: { domainId: true } },
      },
    });

    if (sourceTopics.length === 0) {
      throw new BadRequestException('No valid source topics found');
    }

    const clonedTopics = [];

    for (const source of sourceTopics) {
      const topicCode = await this.generateTopicCode(
        period.code,
        source.topicType,
      );

      const cloned = await this.prisma.preThesisTopic.create({
        data: {
          topicCode,
          periodId: period.id,
          templateId: source.templateId,
          instructorId,
          topicType: source.topicType,
          title: source.title,
          description: source.description,
          phase1Requirements: source.phase1Requirements,
          phase2Requirements: source.phase2Requirements,
          prerequisites: source.prerequisites,
          references: source.references,
          extraInstructors: source.extraInstructors, // CRITICAL: Copy extraInstructors from source
          maxStudents: source.maxStudents,
          currentStudents: 0,
          status: 'ACTIVE',
          ...(source.domains.length > 0 && {
            domains: {
              create: source.domains.map((d) => ({ domainId: d.domainId })),
            },
          }),
        },
        include: {
          instructor: {
            select: {
              id: true,
              userId: true,
              fullName: true,
            },
          },
          period: true,
          domains: {
            include: { domain: { select: { id: true, name: true } } },
          },
        },
      });

      clonedTopics.push({
        ...cloned,
        domains: cloned.domains.map((d) => d.domain),
      });
    }

    return {
      cloned: clonedTopics.length,
      topics: clonedTopics,
    };
  }

  private async generateTopicCode(
    periodCode: string,
    topicType: TopicType,
  ): Promise<string> {
    // Get the count of pre-thesis topics with same period and type
    const count = await this.prisma.preThesisTopic.count({
      where: {
        period: {
          code: periodCode,
        },
        topicType,
      },
    });

    // Format: SEM1-2526-DCLV-001
    const number = String(count + 1).padStart(3, '0');
    return `${periodCode}-${topicType}-${number}`;
  }
}
