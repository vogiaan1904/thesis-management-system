import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { BatchStatus, CourseType } from '@prisma/client';

@WebSocketGateway({
  namespace: 'course-enrollments',
  cors: { origin: '*' },
})
export class CourseEnrollmentsGateway {
  @WebSocketServer()
  server: Server;

  notifyBatchCompleted(
    batchId: string,
    status: BatchStatus,
    courseType: CourseType,
    totalStudents: number,
  ) {
    this.server.emit('batch-processing-complete', {
      batchId,
      status,
      courseType,
      totalStudents,
    });
  }
}
