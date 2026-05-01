import client from './client';
import type { ApiResponse } from '@inventory/shared';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  relatedRequestId?: string;
  relatedItemId?: string;
  createdAt: string;
}

export const notificationsApi = {
  getAll: () =>
    client.get<ApiResponse<Notification[]>>('/notifications'),
  getUnreadCount: () =>
    client.get<ApiResponse<{ count: number }>>('/notifications/unread-count'),
  markRead: (id: string) =>
    client.patch<ApiResponse<null>>(`/notifications/${id}/read`),
  markAllRead: () =>
    client.patch<ApiResponse<null>>('/notifications/read-all'),
};
