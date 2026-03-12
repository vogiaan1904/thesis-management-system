import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { PreThesisApplicationStatus } from '@prisma/client';

interface ApplicationStatusPayload {
  id: string;
  studentId: string;
  topicId: string;
  status: PreThesisApplicationStatus;
  instructorComment?: string | null;
  topic?: {
    instructorId: string;
    maxStudents: number;
    currentStudents: number;
  };
}

interface NewApplicationPayload {
  id: string;
  student: { fullName: string; userId: string };
  topic?: {
    instructorId: string;
    topicCode: string;
    title: string;
  };
}

interface VerificationPayload {
  id: string;
  studentId: string;
  status: PreThesisApplicationStatus;
  topic?: {
    instructorId: string;
  };
  student?: { fullName: string };
}

@WebSocketGateway({
  namespace: 'pre-thesis-applications',
  cors: { origin: '*' },
})
export class PreThesisApplicationsGateway {
  constructor(private prisma: PrismaService) {}

  @WebSocketServer()
  server: Server;

  @SubscribeMessage('subscribe-topic')
  async handleSubscribeTopic(
    @ConnectedSocket() client: Socket,
    @MessageBody() topicId: string,
  ) {
    client.join(`topic-${topicId}`);

    // Send current slot availability
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id: topicId },
    });

    if (topic) {
      client.emit('slots-update', {
        topicId,
        available: topic.maxStudents - topic.currentStudents,
        total: topic.maxStudents,
      });
    }
  }

  @SubscribeMessage('unsubscribe-topic')
  handleUnsubscribeTopic(
    @ConnectedSocket() client: Socket,
    @MessageBody() topicId: string,
  ) {
    client.leave(`topic-${topicId}`);
  }

  // Called when instructor accepts/denies
  notifyStatusChange(application: ApplicationStatusPayload) {
    // Notify the specific student
    this.server.emit(`student-${application.studentId}`, {
      type: 'status-change',
      applicationId: application.id,
      newStatus: application.status,
      instructorComment: application.instructorComment,
    });

    // Update slot count for all subscribers
    if (
      application.status === PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED &&
      application.topic
    ) {
      this.server.to(`topic-${application.topicId}`).emit('slots-update', {
        topicId: application.topicId,
        available:
          application.topic.maxStudents - application.topic.currentStudents,
        total: application.topic.maxStudents,
      });
    }
  }

  // Called when new application is submitted
  notifyNewApplication(application: NewApplicationPayload) {
    // Notify instructor
    if (application.topic && application.topic.instructorId) {
      this.server.emit(`instructor-${application.topic.instructorId}`, {
        type: 'new-application',
        applicationId: application.id,
        studentName: application.student.fullName,
        studentId: application.student.userId,
        topicCode: application.topic.topicCode,
        topicTitle: application.topic.title,
      });
    }
  }

  // Called when verification is complete
  notifyVerificationComplete(application: VerificationPayload) {
    // Notify student
    this.server.emit(`student-${application.studentId}`, {
      type: 'verification-complete',
      applicationId: application.id,
      status: application.status,
    });

    // Notify instructor
    if (application.topic && application.topic.instructorId) {
      this.server.emit(`instructor-${application.topic.instructorId}`, {
        type: 'verification-complete',
        applicationId: application.id,
        studentName: application.student?.fullName,
        status: application.status,
      });
    }
  }
}
