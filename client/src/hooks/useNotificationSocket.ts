import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import type { AppNotification } from '../types/notification';

const SOCKET_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api')
  .replace(/\/api$/, '');

interface UseNotificationSocketOptions {
  onNotification: (notification: AppNotification) => void;
  onUnreadCount: (count: number) => void;
}

export function useNotificationSocket({
  onNotification,
  onUnreadCount,
}: UseNotificationSocketOptions) {
  const onNotificationRef = useRef(onNotification);
  const onUnreadCountRef = useRef(onUnreadCount);
  onNotificationRef.current = onNotification;
  onUnreadCountRef.current = onUnreadCount;

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    const socket: Socket = io(`${SOCKET_URL}/notifications`, {
      transports: ['websocket'],
      auth: { token },
    });

    socket.on('notification', (data: AppNotification) => {
      onNotificationRef.current(data);
    });

    socket.on('unread-count', (data: { count: number }) => {
      onUnreadCountRef.current(data.count);
    });

    return () => {
      socket.disconnect();
    };
  }, []);
}
