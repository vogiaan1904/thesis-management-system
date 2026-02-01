import {
  Controller,
  Post,
  Get,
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
        if (
          !file.originalname.match(/\.(xlsx|xls)$/) ||
          !file.mimetype.includes('spreadsheet')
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
        if (
          !file.originalname.match(/\.(xlsx|xls)$/) ||
          !file.mimetype.includes('spreadsheet')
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
    @Query() filters: { periodId?: string; courseType?: string },
  ) {
    return this.courseEnrollmentsService.findAllBatches(filters);
  }

  @Get()
  async getEnrollments(
    @Query()
    filters: { periodId?: string; courseType?: string; batchId?: string },
  ) {
    return this.courseEnrollmentsService.findAllEnrollments(filters);
  }

  @Post('batches/:id/reprocess')
  async reprocessBatch(@Param('id') batchId: string) {
    return this.courseEnrollmentsService.reprocessBatch(batchId);
  }
}
