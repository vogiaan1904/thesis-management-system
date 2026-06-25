import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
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
  cors: { origin: process.env.CORS_ORIGIN || false },
})
export class PreThesisApplicationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(PreThesisApplicationsGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string) ||
        (client.handshake.query?.token as string);

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      const userId: string = payload.sub;

      client.data.userId = userId;
      client.join(`user-${userId}`);

      this.logger.log(`User ${userId} connected to pre-thesis-applications`);
    } catch (error) {
      this.logger.warn(
        `Pre-thesis-applications socket auth failed: ${(error as Error).message}`,
      );
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId as string | undefined;
    if (userId) {
      this.logger.log(
        `User ${userId} disconnected from pre-thesis-applications`,
      );
    }
  }

  @SubscribeMessage('subscribe-topic')
  async handleSubscribeTopic(
    @ConnectedSocket() client: Socket,
    @MessageBody() topicId: string,
  ) {
    if (!client.data.userId) return;

    client.join(`topic-${topicId}`);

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

  notifyStatusChange(application: ApplicationStatusPayload) {
    // Target the specific student's room — not a global broadcast
    this.server.to(`user-${application.studentId}`).emit('status-change', {
      applicationId: application.id,
      newStatus: application.status,
      instructorComment: application.instructorComment,
    });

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

  notifyNewApplication(application: NewApplicationPayload) {
    if (application.topic?.instructorId) {
      // Target the instructor's room — not a global broadcast
      this.server
        .to(`user-${application.topic.instructorId}`)
        .emit('new-application', {
          applicationId: application.id,
          studentName: application.student.fullName,
          studentId: application.student.userId,
          topicCode: application.topic.topicCode,
          topicTitle: application.topic.title,
        });
    }
  }

  notifyVerificationComplete(application: VerificationPayload) {
    this.server
      .to(`user-${application.studentId}`)
      .emit('verification-complete', {
        applicationId: application.id,
        status: application.status,
      });

    if (application.topic?.instructorId) {
      this.server
        .to(`user-${application.topic.instructorId}`)
        .emit('verification-complete', {
          applicationId: application.id,
          studentName: application.student?.fullName,
          status: application.status,
        });
    }
  }
}
