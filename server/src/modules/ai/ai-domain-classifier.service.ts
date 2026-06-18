import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AiService } from './ai.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { DomainAutoClassifiedEvent } from '../notifications/notification-events';

interface ClassificationResult {
  domainId: string;
  domainName: string;
  assignedGroups: string[];
  skipped: boolean;
  error?: string;
}

@Injectable()
export class AiDomainClassifierService {
  private readonly logger = new Logger(AiDomainClassifierService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Classify all domains flagged with needsGroupClassification = true.
   * Called by the cron scheduler.
   */
  async classifyPendingDomains(): Promise<ClassificationResult[]> {
    if (!this.aiService.isConfigured) {
      return [];
    }

    const pendingDomains = await this.prisma.domain.findMany({
      where: { needsGroupClassification: true, isActive: true },
      select: { id: true, name: true },
    });

    if (pendingDomains.length === 0) {
      return [];
    }

    this.logger.log(
      `Found ${pendingDomains.length} domain(s) pending classification`,
    );

    // Fetch all groups with their member domain names (for prompt context)
    const groups = await this.prisma.domainGroup.findMany({
      include: {
        members: {
          include: {
            domain: { select: { name: true } },
          },
        },
      },
    });

    if (groups.length === 0) {
      this.logger.warn('No domain groups exist — skipping classification');
      return [];
    }

    const results: ClassificationResult[] = [];

    for (const domain of pendingDomains) {
      const result = await this.classifyDomain(domain, groups);
      results.push(result);
    }

    return results;
  }

  private async classifyDomain(
    domain: { id: string; name: string },
    groups: Array<{
      id: string;
      name: string;
      members: Array<{ domain: { name: string } }>;
    }>,
  ): Promise<ClassificationResult> {
    const prompt = this.buildPrompt(domain.name, groups);

    const response = await this.aiService.generateContent(prompt);

    if (!response) {
      this.logger.warn(
        `AI classification failed for domain "${domain.name}" — will retry next cycle`,
      );
      return {
        domainId: domain.id,
        domainName: domain.name,
        assignedGroups: [],
        skipped: true,
        error: 'AI call failed',
      };
    }

    // Parse group IDs from AI response
    let groupIds: string[];
    try {
      const parsed = JSON.parse(response);
      groupIds = Array.isArray(parsed)
        ? parsed.filter((id: unknown) => typeof id === 'string')
        : [];
    } catch {
      this.logger.warn(
        `Failed to parse AI response for domain "${domain.name}": ${response}`,
      );
      return {
        domainId: domain.id,
        domainName: domain.name,
        assignedGroups: [],
        skipped: true,
        error: 'Invalid AI response format',
      };
    }

    // Validate that returned IDs actually exist
    const validGroupIds = new Set(groups.map((g) => g.id));
    const confirmedIds = groupIds.filter((id) => validGroupIds.has(id));

    // Persist memberships and clear the flag atomically. If a crash occurred
    // between the two writes, the domain would stay flagged but already have
    // memberships, so the next cron cycle would re-process it and risk
    // duplicate memberships.
    await this.prisma.$transaction(async (tx) => {
      if (confirmedIds.length > 0) {
        await tx.domainGroupMember.createMany({
          data: confirmedIds.map((groupId) => ({
            groupId,
            domainId: domain.id,
          })),
          skipDuplicates: true,
        });
      }

      // Clear the flag
      await tx.domain.update({
        where: { id: domain.id },
        data: { needsGroupClassification: false },
      });
    });

    const assignedGroupNames = confirmedIds.map(
      (id) => groups.find((g) => g.id === id)?.name ?? id,
    );

    this.logger.log(
      `Classified domain "${domain.name}" into groups: [${assignedGroupNames.join(', ')}]`,
    );

    // Notify admins
    this.eventEmitter.emit(NOTIFICATION_EVENTS.DOMAIN_AUTO_CLASSIFIED, {
      domainId: domain.id,
      domainName: domain.name,
      groupNames: assignedGroupNames,
      groupCount: confirmedIds.length,
    } as DomainAutoClassifiedEvent);

    return {
      domainId: domain.id,
      domainName: domain.name,
      assignedGroups: assignedGroupNames,
      skipped: false,
    };
  }

  private buildPrompt(
    domainName: string,
    groups: Array<{
      id: string;
      name: string;
      members: Array<{ domain: { name: string } }>;
    }>,
  ): string {
    const groupLines = groups
      .map((g) => {
        const memberNames = g.members
          .map((m) => m.domain.name)
          .slice(0, 15)
          .join(', ');
        const suffix = g.members.length > 15 ? ', ...' : '';
        return `- ID: "${g.id}" | Name: "${g.name}" | Members: ${memberNames}${suffix}`;
      })
      .join('\n');

    return `You are classifying a research domain into existing groups for a Computer Science & Engineering department.

New domain to classify: "${domainName}"

Existing groups:
${groupLines}

Rules:
- A domain can belong to multiple groups if it genuinely spans multiple fields
- Only return groups where this domain is a strong topical fit
- Return an empty array [] if no existing group is a good match
- Return ONLY a JSON array of group ID strings, nothing else

Example response: ["id1", "id2"]`;
  }
}
