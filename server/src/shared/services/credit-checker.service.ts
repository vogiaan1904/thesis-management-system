import { Injectable, Logger } from '@nestjs/common';
import { BatchCreditRequirement } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { parseStudentId } from '../utils/student-id-parser';

export interface CreditVerificationResult {
  success: boolean;
  minimumRequired?: number;
  actualCredits?: number;
  reason?: string;
}

@Injectable()
export class CreditCheckerService {
  private readonly logger = new Logger(CreditCheckerService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Get credit requirement from database by batch year, major, and program
   * Supports wildcard matching: tries exact match first, then falls back to wildcard ('*')
   */
  async getRequirement(
    major: string,
    program: string,
    batchYear: number,
  ): Promise<BatchCreditRequirement | null> {
    // Try exact match first
    const exactMatch = await this.prisma.batchCreditRequirement.findUnique({
      where: {
        batchYear_major: {
          batchYear,
          major,
        },
      },
    });

    if (exactMatch) {
      this.logger.debug(
        `Found exact credit requirement: ${major} ${program} batch ${batchYear}`,
      );
      return exactMatch;
    }

    // Try wildcard match if exact match not found (major: '*' covers all majors for a batch year)
    const wildcardMatch = await this.prisma.batchCreditRequirement.findUnique({
      where: {
        batchYear_major: {
          batchYear,
          major: '*',
        },
      },
    });

    if (wildcardMatch) {
      this.logger.debug(
        `Using wildcard credit requirement for ${major} batch ${batchYear}`,
      );
      return wildcardMatch;
    }

    this.logger.warn(
      `No credit requirement found for ${major} ${program} batch ${batchYear}`,
    );
    return null;
  }

  /**
   * Calculate minimum credits required based on the formula:
   * minimumRequired = (totalRequiredCredits - thesisCourseCredits) × minimumPercentage
   */
  calculateMinimumCredits(requirement: BatchCreditRequirement): number {
    const result =
      (requirement.totalRequiredCredits - requirement.thesisCourseCredits) *
      requirement.minimumPercentage;

    // Round up to the nearest integer (student needs at least this many credits)
    return Math.ceil(result);
  }

  /**
   * Verify if a student has sufficient credits to register for thesis
   * Returns detailed result with success status and reason if failed
   */
  async verifyStudentCredits(
    studentId: string,
    claimedCredits: number | null,
  ): Promise<CreditVerificationResult> {
    // Guard: credits not yet available (null from Excel with missing credits column)
    if (claimedCredits === null || claimedCredits === undefined) {
      return {
        success: false,
        reason: 'Credit data not available — please update credits manually',
      };
    }

    // Parse student ID to extract batch year, major, and program
    const info = parseStudentId(studentId);

    if (!info.isValid || !info.batchYear) {
      const message =
        info.errorMessage || `Cannot parse student ID: ${studentId}`;
      this.logger.error(message);
      return {
        success: false,
        reason: message,
      };
    }

    const batchYear = info.batchYear;

    this.logger.log(
      `Verifying credits for ${studentId}: ${claimedCredits} credits, batch ${batchYear}, major ${info.majorCode}, program ${info.programCode}`,
    );

    // Look up credit requirement
    const requirement = await this.getRequirement(
      info.majorCode,
      info.programCode,
      batchYear,
    );

    if (!requirement) {
      // STRICT MODE: Fail if requirement not found
      const message = `No credit requirement configured for ${info.majorCode} ${info.programCode} batch ${batchYear}`;
      this.logger.warn(message);
      return {
        success: false,
        actualCredits: claimedCredits,
        reason: message,
      };
    }

    // Calculate minimum required credits
    const minimumRequired = this.calculateMinimumCredits(requirement);

    // Check if student meets requirement
    const success = claimedCredits >= minimumRequired;

    if (success) {
      this.logger.log(
        `Student ${studentId} PASSED credit check: ${claimedCredits} >= ${minimumRequired}`,
      );
      return {
        success: true,
        minimumRequired,
        actualCredits: claimedCredits,
      };
    } else {
      const reason = `Insufficient credits: ${claimedCredits} < ${minimumRequired} required (${requirement.totalRequiredCredits - requirement.thesisCourseCredits} × ${requirement.minimumPercentage * 100}%)`;
      this.logger.warn(`Student ${studentId} FAILED credit check: ${reason}`);
      return {
        success: false,
        minimumRequired,
        actualCredits: claimedCredits,
        reason,
      };
    }
  }

  /**
   * Get all batch requirements (for admin management)
   */
  async getAllRequirements(): Promise<BatchCreditRequirement[]> {
    return this.prisma.batchCreditRequirement.findMany({
      orderBy: [{ batchYear: 'desc' }, { major: 'asc' }],
    });
  }

  /**
   * Get batch requirements by filters
   */
  async getRequirementsByFilter(filters: {
    batchYear?: number;
    major?: string;
  }): Promise<BatchCreditRequirement[]> {
    return this.prisma.batchCreditRequirement.findMany({
      where: {
        ...(filters.batchYear && { batchYear: filters.batchYear }),
        ...(filters.major && { major: filters.major }),
      },
      orderBy: [{ batchYear: 'desc' }, { major: 'asc' }],
    });
  }
}
