import client from './client';
import type { ApiResponse, Item, ItemTransaction, PaginatedResponse } from '@inventory/shared';

export interface ItemFilters {
  departmentId?: string;
  categoryId?: string;
  condition?: string;
  lowStockOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdjustQuantityDto {
  quantity: number;
  transactionType: 'add' | 'subtract' | 'set';
  reason: string;
}

export const itemsApi = {
  getAll: (filters: ItemFilters = {}) =>
    client.get<ApiResponse<PaginatedResponse<Item>>>('/items', { params: filters }),
  getById: (id: string) =>
    client.get<ApiResponse<Item>>(`/items/${id}`),
  create: (data: Partial<Item>) =>
    client.post<ApiResponse<Item>>('/items', data),
  update: (id: string, data: Partial<Item>) =>
    client.put<ApiResponse<Item>>(`/items/${id}`, data),
  remove: (id: string) =>
    client.delete<ApiResponse<null>>(`/items/${id}`),
  adjustQuantity: (id: string, data: AdjustQuantityDto) =>
    client.patch<ApiResponse<Item>>(`/items/${id}/quantity`, data),
  getTransactions: (id: string) =>
    client.get<ApiResponse<ItemTransaction[]>>(`/items/${id}/transactions`),
  getLowStock: () =>
    client.get<ApiResponse<Item[]>>('/items/low-stock'),
  search: (q: string) =>
    client.get<ApiResponse<Item[]>>('/items/search', { params: { q } }),
};
