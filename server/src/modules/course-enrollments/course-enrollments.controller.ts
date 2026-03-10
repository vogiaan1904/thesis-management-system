import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Query,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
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
   * Verifies ThesisEnrollment records against enrollment data
   */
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
    if (page) pagination.page = parseInt(page, 10);
    if (limit) pagination.limit = parseInt(limit, 10);

    return this.courseEnrollmentsService.findAllBatches(
      { periodId, courseType },
      pagination,
    );
  }

  @Get()
  async getEnrollments(
    @Query()
    query: {
      periodId?: string;
      courseType?: string;
      batchId?: string;
      page?: string;
      limit?: string;
    },
  ) {
    const { periodId, courseType, batchId, page, limit } = query;
    const pagination = new PaginationDto();
    if (page) pagination.page = parseInt(page, 10);
    if (limit) pagination.limit = parseInt(limit, 10);

    return this.courseEnrollmentsService.findAllEnrollments(
      { periodId, courseType, batchId },
      pagination,
    );
  }

  /**
   * Manually update credits for a single CourseEnrollment and re-trigger verification
   * for the linked PreThesisApplication or ThesisEnrollment.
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
