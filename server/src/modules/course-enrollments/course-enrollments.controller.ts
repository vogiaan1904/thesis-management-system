import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Query,
  Param,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response, Express } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, User, CourseType } from '@prisma/client';
import { CourseEnrollmentsService } from './course-enrollments.service';
import {
  UploadPreThesisExcelDto,
  UploadThesisExcelDto,
} from './dto/upload-excel.dto';
import { UpdateEnrollmentCreditsDto } from './dto/update-enrollment-credits.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';

function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@]/.test(value)) return `'${value}`;
  return value;
}

@Controller('course-enrollments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class CourseEnrollmentsController {
  constructor(
    private readonly courseEnrollmentsService: CourseEnrollmentsService,
  ) {}

  /**
   * Upload EDUSoft Excel for PRE_THESIS course verification
   * Verifies PreThesisApplication records against enrollment data
   */
  @Throttle({ short: { limit: 5, ttl: 60000 } })
  @Post('pre-thesis/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (req, file, cb) => {
        const validMimetypes = [
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ];
        if (
          !file.originalname.match(/\.(xlsx|xls)$/) ||
          !validMimetypes.includes(file.mimetype)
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
  async uploadPreThesisExcel(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadPreThesisExcelDto,
    @CurrentUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('Excel file is required');
    }

    return this.courseEnrollmentsService.uploadExcel(
      file,
      dto.periodId,
      CourseType.PRE_THESIS,
      user.id,
    );
  }

  /**
   * Upload EDUSoft Excel for THESIS course verification
   * Verifies Thesis enrollment status against EDUSoft enrollment data
   */
  @Throttle({ short: { limit: 5, ttl: 60000 } })
  @Post('thesis/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (req, file, cb) => {
        const validMimetypes = [
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ];
        if (
          !file.originalname.match(/\.(xlsx|xls)$/) ||
          !validMimetypes.includes(file.mimetype)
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
  async uploadThesisExcel(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadThesisExcelDto,
    @CurrentUser() user: User,
  ) {
    if (!file) {
      throw new BadRequestException('Excel file is required');
    }

    return this.courseEnrollmentsService.uploadExcel(
      file,
      dto.periodId,
      CourseType.THESIS,
      user.id,
    );
  }

  @Get('batches')
  async getBatches(
    @Query()
    query: {
      periodId?: string;
      courseType?: string;
      page?: string;
      limit?: string;
    },
  ) {
    const { periodId, courseType, page, limit } = query;
    const pagination = new PaginationDto();
    pagination.page = Math.max(1, parseInt(page || '1', 10) || 1);
    pagination.limit = Math.min(
      100,
      Math.max(1, parseInt(limit || '10', 10) || 10),
    );

    return this.courseEnrollmentsService.findAllBatches(
      { periodId, courseType },
      pagination,
    );
  }

  @Get('export')
  async exportEnrollments(
    @Query()
    query: {
      periodId?: string;
      courseType?: string;
      search?: string;
      creditsFilter?: 'all' | 'no_credits' | 'has_credits';
    },
    @Res() res: Response,
  ) {
    const data = await this.courseEnrollmentsService.exportEnrollments(query);

    // Build CSV
    const header = 'Student ID,Full Name,Credits,Created At';
    const rows = data.map(
      (e) =>
        `"${sanitizeCsvCell(e.studentId)}","${sanitizeCsvCell(e.studentName)}",${e.credits ?? ''},"${e.createdAt?.toISOString() ?? ''}"`,
    );
    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="course-enrollments-${Date.now()}.csv"`,
    );
    res.send('\uFEFF' + csv);
  }

  @Get()
  async getEnrollments(
    @Query()
    query: {
      periodId?: string;
      courseType?: string;
      batchId?: string;
      search?: string;
      creditsFilter?: 'all' | 'no_credits' | 'has_credits';
      page?: string;
      limit?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const {
      periodId,
      courseType,
      batchId,
      search,
      creditsFilter,
      page,
      limit,
      sortBy,
      sortOrder,
    } = query;
    const pagination = new PaginationDto();
    pagination.page = Math.max(1, parseInt(page || '1', 10) || 1);
    pagination.limit = Math.min(
      100,
      Math.max(1, parseInt(limit || '10', 10) || 10),
    );
    if (sortBy) pagination.sortBy = sortBy;
    if (sortOrder) pagination.sortOrder = sortOrder;

    return this.courseEnrollmentsService.findAllEnrollments(
      { periodId, courseType, batchId, search, creditsFilter },
      pagination,
    );
  }

  @Delete('bulk')
  async bulkDelete(@Body() body: { ids: string[] }) {
    if (!body.ids?.length) {
      throw new BadRequestException('ids array is required');
    }
    return this.courseEnrollmentsService.bulkDelete(body.ids);
  }

  @Patch('bulk-credits')
  async bulkUpdateCredits(
    @Body() body: { ids: string[]; credits: number },
    @CurrentUser() user: User,
  ) {
    if (!body.ids?.length) {
      throw new BadRequestException('ids array is required');
    }
    if (body.credits === undefined || body.credits === null) {
      throw new BadRequestException('credits is required');
    }
    return this.courseEnrollmentsService.bulkUpdateCredits(
      body.ids,
      body.credits,
      user.id,
    );
  }

  /**
   * Manually update credits for a single CourseEnrollment and re-trigger verification
   * for the linked PreThesisApplication or Thesis enrollment.
   */
  @Patch(':id/credits')
  async updateCredits(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentCreditsDto,
    @CurrentUser() user: User,
  ) {
    return this.courseEnrollmentsService.updateCreditsAndReverify(
      id,
      dto.credits,
      user.id,
    );
  }
}
