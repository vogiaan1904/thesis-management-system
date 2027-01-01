import { PaginatedResult, PaginationDto } from '../dto/pagination.dto';

/**
 * Pagination utility for consistent paginated responses across the application.
 *
 * @example
 * // In service method:
 * async findAll(filterDto: MyFilterDto) {
 *   return paginate<MyEntity>(
 *     this.prisma.myEntity,
 *     { where: { status: filterDto.status } },
 *     filterDto,
 *   );
 * }
 */

type PrismaModel = {
  findMany: (args?: any) => Promise<any[]>;
  count: (args?: any) => Promise<number>;
};

interface PaginateOptions {
  where?: Record<string, unknown>;
  include?: Record<string, unknown>;
  select?: Record<string, unknown>;
  orderBy?: Record<string, unknown> | Record<string, unknown>[];
}

/**
 * Generic pagination function for Prisma models.
 * Executes findMany and count in parallel for optimal performance.
 *
 * @param model - Prisma model delegate (e.g., this.prisma.user)
 * @param options - Prisma query options (where, include, select, orderBy)
 * @param pagination - Pagination parameters (page, limit)
 * @returns Paginated result with data and meta information
 */
export async function paginate<T>(
  model: PrismaModel,
  options: PaginateOptions,
  pagination?: PaginationDto,
): Promise<PaginatedResult<T>> {
  const page = pagination?.page ?? 1;
  const limit = pagination?.limit ?? 10;
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    model.findMany({
      ...options,
      skip,
      take: limit,
    }),
    model.count({ where: options.where }),
  ]);

  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Creates pagination metadata from total count and pagination params.
 * Use when you need to build paginated response manually.
 *
 * @param total - Total number of items
 * @param pagination - Pagination parameters
 * @returns Meta object for paginated response
 */
export function createPaginationMeta(
  total: number,
  pagination?: PaginationDto,
): PaginatedResult<unknown>['meta'] {
  const page = pagination?.page ?? 1;
  const limit = pagination?.limit ?? 10;

  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

/**
 * Extracts skip and take values from pagination DTO.
 * Use when you need manual control over the query.
 *
 * @param pagination - Pagination parameters
 * @returns Object with skip and take values
 */
export function getPaginationParams(pagination?: PaginationDto): {
  skip: number;
  take: number;
} {
  const page = pagination?.page ?? 1;
  const limit = pagination?.limit ?? 10;

  return {
    skip: (page - 1) * limit,
    take: limit,
  };
}

/**
 * Builds Prisma orderBy from pagination sort params with field whitelisting.
 * Supports nested fields via dot notation (e.g., 'student.fullName' → { student: { fullName: order } }).
 *
 * @param pagination - Pagination parameters with optional sortBy/sortOrder
 * @param allowedFields - Whitelist of allowed sort fields
 * @param defaultField - Default sort field
 * @param defaultOrder - Default sort order
 * @returns Prisma orderBy object
 */
export function getSortParams(
  pagination: PaginationDto | undefined,
  allowedFields: string[],
  defaultField: string,
  defaultOrder: 'asc' | 'desc' = 'asc',
): Record<string, unknown> | Record<string, unknown>[] {
  const field =
    pagination?.sortBy && allowedFields.includes(pagination.sortBy)
      ? pagination.sortBy
      : defaultField;
  const order = pagination?.sortOrder ?? defaultOrder;

  // Support nested fields via dot notation
  if (field.includes('.')) {
    const parts = field.split('.');
    let result: Record<string, unknown> = { [parts[parts.length - 1]]: order };
    for (let i = parts.length - 2; i >= 0; i--) {
      result = { [parts[i]]: result };
    }
    return result;
  }

  return { [field]: order };
}

const MAX_LIMIT = 100;

/**
 * Builds pagination from raw query strings, for endpoints that don't bind PaginationDto.
 * Zero and non-numeric values fall back to the defaults; the rest is clamped.
 */
export function parsePagination(page?: string, limit?: string): PaginationDto {
  const pagination = new PaginationDto();
  pagination.page = Math.max(1, parseInt(page, 10) || pagination.page);
  pagination.limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(limit, 10) || pagination.limit),
  );
  return pagination;
}
