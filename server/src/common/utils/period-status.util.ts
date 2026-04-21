import { BadRequestException } from '@nestjs/common';

/**
 * Assert that a period is in one of the allowed statuses for a given operation.
 * Throws BadRequestException if the period status is not allowed.
 */
export function assertPeriodStatus(
  period: { id: string; status: string; code?: string },
  allowedStatuses: string[],
  operation: string,
): void {
  if (!allowedStatuses.includes(period.status)) {
    throw new BadRequestException(
      `Cannot ${operation} — period "${period.code ?? period.id}" is in ${period.status} status. Allowed: ${allowedStatuses.join(', ')}.`,
    );
  }
}
