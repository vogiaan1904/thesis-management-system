import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { notificationService } from '../services/api';
import { useNotificationSocket } from './useNotificationSocket';
import type { AppNotification } from '../types/notification';

export function useNotifications() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  // Fetch unread count
  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationService.getUnreadCount(),
    refetchInterval: 60_000, // Poll every 60s as fallback
  });

  // Fetch notifications (paginated)
  const {
    data: notificationsData,
    isLoading,
  } = useQuery({
    queryKey: ['notifications', 'list', page],
    queryFn: () => notificationService.getNotifications({ page, limit: 20 }),
  });

  // Socket handler: new notification arrives
  const handleNewNotification = useCallback(
    (notification: AppNotification) => {
      // Invalidate queries to refetch fresh data
      queryClient.invalidateQueries({ queryKey: ['notifications'] });

      // Show toast for high priority
      if (notification.priority === 'HIGH') {
        toast(notification.title, { duration: 5000 });
      }
    },
    [queryClient],
  );

  // Socket handler: unread count update
  const handleUnreadCount = useCallback(
    (count: number) => {
      queryClient.setQueryData(['notifications', 'unread-count'], count);
    },
    [queryClient],
  );

  // Connect socket
  useNotificationSocket({
    onNotification: handleNewNotification,
    onUnreadCount: handleUnreadCount,
  });

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  return {
    notifications: notificationsData?.data ?? [],
    meta: notificationsData?.meta,
    unreadCount,
    isLoading,
    page,
    setPage,
    markAsRead: markAsReadMutation.mutate,
    markAllAsRead: markAllAsReadMutation.mutate,
  };
}
