import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  namespace: 'notifications',
  cors: { origin: process.env.CORS_ORIGIN || false },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(private readonly jwtService: JwtService) {}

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
      const userId = payload.sub;

      client.data.userId = userId;
      client.join(`user-${userId}`);

      this.logger.log(`User ${userId} connected to notifications`);
    } catch (error) {
      this.logger.warn(`Notification socket auth failed: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId;
    if (userId) {
      this.logger.log(`User ${userId} disconnected from notifications`);
    }
  }

  /** Send notification to a specific user via their room */
  sendToUser(userId: string, notification: Record<string, unknown>) {
    this.server.to(`user-${userId}`).emit('notification', notification);
  }

  /** Send unread count update to a specific user */
  sendUnreadCount(userId: string, count: number) {
    this.server.to(`user-${userId}`).emit('unread-count', { count });
  }
}
