import { Injectable } from '@nestjs/common';
import {
  PreThesisApplicationStatus,
  ThesisStatus,
  TopicStatus,
} from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../../infra/prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getSummary() {
    const [
      totalTopics,
      activeTopics,
      fullTopics,
      totalRegistrations,
      pendingRegistrations,
      acceptedRegistrations,
      verifiedRegistrations,
      totalStudents,
      totalInstructors,
    ] = await Promise.all([
      this.prisma.preThesisTopic.count(),
      this.prisma.preThesisTopic.count({
        where: { status: TopicStatus.ACTIVE },
      }),
      this.prisma.preThesisTopic.count({ where: { status: TopicStatus.FULL } }),
      this.prisma.thesis.count(),
      this.prisma.thesis.count({ where: { status: ThesisStatus.IN_PROGRESS } }),
      this.prisma.thesis.count({
        where: { status: ThesisStatus.PHASE1_SUBMITTED },
      }),
      this.prisma.thesis.count({
        where: { status: ThesisStatus.PHASE2_SUBMITTED },
      }),
      this.prisma.thesis.count({ where: { status: ThesisStatus.COMPLETED } }),
      this.prisma.user.count({ where: { role: 'STUDENT' } }),
      this.prisma.user.count({ where: { role: 'INSTRUCTOR' } }),
    ]);

    return {
      topics: {
        total: totalTopics,
        active: activeTopics,
        full: fullTopics,
      },
      registrations: {
        total: totalRegistrations,
        pending: pendingRegistrations,
        accepted: acceptedRegistrations,
        verified: verifiedRegistrations,
      },
      users: {
        students: totalStudents,
        instructors: totalInstructors,
      },
    };
  }

  async getInstructorLoad() {
    const instructors = await this.prisma.user.findMany({
      where: { role: 'INSTRUCTOR' },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
      },
    });

    // Fetch topics separately to avoid complex joins
    const topicsData = await Promise.all(
      instructors.map(async (instructor) => {
        const topics = await this.prisma.preThesisTopic.findMany({
          where: { instructorId: instructor.id },
          select: {
            id: true,
            topicCode: true,
            title: true,
            maxStudents: true,
            currentStudents: true,
            status: true,
          },
        });

        return {
          instructor: {
            id: instructor.id,
            userId: instructor.userId,
            fullName: instructor.fullName,
            email: instructor.email,
          },
          topicsCount: topics.length,
          totalSlots: topics.reduce((sum, t) => sum + t.maxStudents, 0),
          occupiedSlots: topics.reduce((sum, t) => sum + t.currentStudents, 0),
          topics: topics,
        };
      }),
    );

    return topicsData;
  }

  async exportToExcel(type: 'topics' | 'registrations' | 'instructor-load') {
    const workbook = new ExcelJS.Workbook();

    if (type === 'topics') {
      const topics = await this.prisma.preThesisTopic.findMany({
        include: {
          instructor: {
            select: {
              userId: true,
              fullName: true,
            },
          },
          _count: {
            select: {
              applications: true,
            },
          },
        },
      });

      const worksheet = workbook.addWorksheet('Topics');
      worksheet.columns = [
        { header: 'Topic Code', key: 'topicCode', width: 20 },
        { header: 'Type', key: 'topicType', width: 15 },
        { header: 'Title', key: 'title', width: 40 },
        { header: 'Instructor', key: 'instructor', width: 25 },
        { header: 'Max Students', key: 'maxStudents', width: 15 },
        { header: 'Current Students', key: 'currentStudents', width: 15 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Applications', key: 'applications', width: 15 },
      ];

      topics.forEach((topic) => {
        worksheet.addRow({
          topicCode: topic.topicCode,
          topicType: topic.topicType,
          title: topic.title,
          instructor: topic.instructor.fullName,
          maxStudents: topic.maxStudents,
          currentStudents: topic.currentStudents,
          status: topic.status,
          applications: topic._count.applications,
        });
      });
    } else if (type === 'registrations') {
      // Only export registrations that have been processed by instructors
      // Exclude PENDING_INSTRUCTOR_REVIEW and INSTRUCTOR_DENIED
      const applications = await this.prisma.preThesisApplication.findMany({
        where: {
          status: {
            in: [
              PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
              PreThesisApplicationStatus.VERIFIED,
              PreThesisApplicationStatus.INVALID_CREDITS,
              PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
              PreThesisApplicationStatus.ADMIN_REVOKED,
            ],
          },
        },
        include: {
          student: {
            select: {
              userId: true,
              fullName: true,
              email: true,
              program: true,
            },
          },
          topic: {
            select: {
              topicCode: true,
              title: true,
              instructor: {
                select: {
                  fullName: true,
                },
              },
            },
          },
        },
      });

      const worksheet = workbook.addWorksheet('Applications');
      worksheet.columns = [
        { header: 'Student ID', key: 'studentId', width: 15 },
        { header: 'Student Name', key: 'studentName', width: 25 },
        { header: 'Program', key: 'program', width: 15 },
        { header: 'Topic Code', key: 'topicCode', width: 20 },
        { header: 'Topic Title', key: 'topicTitle', width: 40 },
        { header: 'Instructor', key: 'instructor', width: 25 },
        { header: 'Status', key: 'status', width: 25 },
        { header: 'Applied Date', key: 'appliedDate', width: 20 },
      ];

      applications.forEach((application) => {
        worksheet.addRow({
          studentId: application.student.userId,
          studentName: application.student.fullName,
          program: application.student.program,
          topicCode: application.topic.topicCode,
          topicTitle: application.topic.title,
          instructor: application.topic.instructor.fullName,
          status: application.status,
          appliedDate: application.createdAt,
        });
      });
    } else if (type === 'instructor-load') {
      const instructorLoad = await this.getInstructorLoad();

      const worksheet = workbook.addWorksheet('Instructor Load');
      worksheet.columns = [
        { header: 'Instructor ID', key: 'instructorId', width: 15 },
        { header: 'Instructor Name', key: 'instructorName', width: 25 },
        { header: 'Topics Count', key: 'topicsCount', width: 15 },
        { header: 'Total Slots', key: 'totalSlots', width: 15 },
        { header: 'Occupied Slots', key: 'occupiedSlots', width: 15 },
        { header: 'Available Slots', key: 'availableSlots', width: 15 },
      ];

      instructorLoad.forEach((load) => {
        worksheet.addRow({
          instructorId: load.instructor.userId,
          instructorName: load.instructor.fullName,
          topicsCount: load.topicsCount,
          totalSlots: load.totalSlots,
          occupiedSlots: load.occupiedSlots,
          availableSlots: load.totalSlots - load.occupiedSlots,
        });
      });
    }

    return workbook;
  }
}
