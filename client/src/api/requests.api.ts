import client from './client';
import type { ApiResponse, ItemRequest } from '@inventory/shared';

export interface CreateRequestDto {
  itemId: string;
  requestType: 'reorder' | 'transfer' | 'dispose';
  requestedQuantity: number;
  notes?: string;
  priority?: 'low' | 'normal' | 'high' | 'critical';
}

export const requestsApi = {
  getAll: (filters?: { status?: string; requestType?: string }) =>
    client.get<ApiResponse<ItemRequest[]>>('/requests', { params: filters }),
  getById: (id: string) =>
    client.get<ApiResponse<ItemRequest>>(`/requests/${id}`),
  create: (data: CreateRequestDto) =>
    client.post<ApiResponse<ItemRequest>>('/requests', data),
  review: (id: string, data: { status: 'approved' | 'rejected'; reviewNotes?: string }) =>
    client.patch<ApiResponse<ItemRequest>>(`/requests/${id}/review`, data),
  fulfill: (id: string) =>
    client.patch<ApiResponse<ItemRequest>>(`/requests/${id}/fulfill`),
};
