import {
  Controller,
  Get,
  Param,
  UseGuards,
  Res,
  ForbiddenException,
  StreamableFile,
} from '@nestjs/common';
import { Response } from 'express';
import { DocumentsService } from './documents.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service';

@ApiTags('documents')
@Controller('documents')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('registration/:id/topic-registration-form')
  @ApiOperation({
    summary: 'Download topic registration form (Student: own, Admin: any)',
  })
  @ApiParam({
    name: 'id',
    description: 'Registration ID (UUID)',
  })
  @ApiResponse({
    status: 200,
    description: 'DOCX file downloaded successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to download this registration form',
  })
  @ApiResponse({
    status: 404,
    description: 'Registration not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Registration not verified or template not found',
  })
  async downloadTopicRegistrationForm(
    @Param('id') registrationId: string,
    @CurrentUser() user: any,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    // Check authorization: Student can download own, Admin can download any
    if (user.role === UserRole.STUDENT) {
      const registration = await this.prisma.registration.findUnique({
        where: { id: registrationId },
        select: { studentId: true },
      });

      if (!registration || registration.studentId !== user.id) {
        throw new ForbiddenException(
          'You can only download your own registration forms',
        );
      }
    }
    // ADMIN and INSTRUCTOR can download any registration form

    // Generate the document
    const { buffer, filename } =
      await this.documentsService.generateTopicRegistrationForm(
        registrationId,
      );

    // Set response headers
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });

    return new StreamableFile(buffer);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('templates')
  @ApiOperation({ summary: 'List available document templates (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'List of available templates',
    schema: {
      type: 'object',
      properties: {
        templates: {
          type: 'array',
          items: { type: 'string' },
          example: ['topic-registration.docx'],
        },
      },
    },
  })
  listTemplates(): { templates: string[] } {
    return {
      templates: this.documentsService.listTemplates(),
    };
  }
}
