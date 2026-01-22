import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { DocxGenerator } from './utils/docx-generator.util';
import {
  TopicRegistrationFormData,
  ExtraInstructorData,
} from './interfaces/document-data.interface';

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate Topic Registration Form for a verified registration
   * @param registrationId - UUID of the registration
   * @returns Buffer containing the generated DOCX file
   */
  async generateTopicRegistrationForm(
    registrationId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    // Fetch registration with all required relations
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        student: true,
        topic: {
          include: {
            instructor: true,
            periodRef: true,
          },
        },
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    // Only verified registrations can generate forms
    if (registration.status !== 'VERIFIED') {
      throw new BadRequestException(
        'Only verified registrations can generate forms',
      );
    }

    // Map program code to label
    const programLabels: Record<string, string> = {
      CQ: 'Chất lượng cao',
      CN: 'Chính quy',
      B2: 'Bằng 2',
      SN: 'Song ngữ',
      VLVH: 'Việt-Pháp',
      TX: 'Tín chỉ',
    };

    // Map topic type to label
    const topicTypeLabels: Record<string, string> = {
      DCLV: 'Đồ án chuyên lĩnh vực',
      DACN: 'Đồ án chuyên ngành',
      DAMHKTMT: 'Đồ án môn học kỹ thuật máy tính',
      LVTN: 'Luận văn tốt nghiệp',
      DATN: 'Đồ án tốt nghiệp',
    };

    // Process extra instructors
    const extraInstructors: ExtraInstructorData[] = registration.topic
      .extraInstructors
      ? (registration.topic.extraInstructors as any[]).map((instructor) => {
          let type: 'internal' | 'industry' | 'external-university' =
            'internal';
          if (instructor.company) {
            type = 'industry';
          } else if (instructor.university) {
            type = 'external-university';
          }

          return {
            ...instructor,
            type,
          };
        })
      : [];

    // Build data object for template
    const data: TopicRegistrationFormData = {
      // Student Information
      studentId: registration.student.userId,
      studentName: registration.student.fullName,
      studentEmail: registration.student.email,
      studentProgram: registration.student.program || '',
      studentProgramLabel:
        programLabels[registration.student.program || ''] ||
        registration.student.program ||
        '',

      // Topic Information
      topicCode: registration.topic.topicCode,
      topicTitleVn: registration.topic.titleVn,
      topicTitleEn: registration.topic.titleEn || undefined,
      topicType: registration.topic.topicType,
      topicTypeLabel:
        topicTypeLabels[registration.topic.topicType] ||
        registration.topic.topicType,
      topicDescription: registration.topic.description,

      // Thesis Project Details
      thesisTitle: registration.thesisTitle || undefined,
      thesisGoals: registration.thesisGoals || undefined,
      thesisRequirements: registration.thesisRequirements || undefined,
      teamMember2Id: registration.teamMember2Id || undefined,
      teamMember2Name: registration.teamMember2Name || undefined,
      hasTeamMember: !!(
        registration.teamMember2Id || registration.teamMember2Name
      ),

      // Main Instructor
      instructorName: registration.topic.instructor.fullName,
      instructorEmail: registration.topic.instructor.email,
      instructorTitle: undefined, // Not stored in User model

      // Extra Instructors
      extraInstructors,
      hasExtraInstructors: extraInstructors.length > 0,

      // Period/Registration Information
      periodCode: registration.topic.periodRef.code,
      periodName: registration.topic.periodRef.name,
      academicYear: registration.topic.periodRef.academicYear,
      registrationDate: registration.createdAt.toLocaleDateString('vi-VN'),
      generatedAt: new Date().toLocaleDateString('vi-VN'),
    };

    // Generate the document
    const templateName = 'topic-registration.docx';
    const buffer = DocxGenerator.generate(templateName, data);

    // Create filename
    const filename = `DangKyDeTai_${registration.student.userId}_${registration.topic.topicCode}.docx`;

    return { buffer, filename };
  }

  /**
   * List all available document templates
   * @returns Array of template filenames
   */
  listTemplates(): string[] {
    return DocxGenerator.listTemplates();
  }

  /**
   * Check if a template exists
   * @param templateName - Name of template file
   * @returns Boolean indicating if template exists
   */
  templateExists(templateName: string): boolean {
    return DocxGenerator.templateExists(templateName);
  }
}
