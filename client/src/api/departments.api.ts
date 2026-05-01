import client from './client';
import type { ApiResponse, Department, Category } from '@inventory/shared';

export const departmentsApi = {
  getAll: () =>
    client.get<ApiResponse<Department[]>>('/departments'),
  getById: (id: string) =>
    client.get<ApiResponse<Department>>(`/departments/${id}`),
  getStats: (id: string) =>
    client.get<ApiResponse<{ totalItems: number; lowStockItems: number }>>(`/departments/${id}/stats`),
  create: (data: Partial<Department>) =>
    client.post<ApiResponse<Department>>('/departments', data),
  update: (id: string, data: Partial<Department>) =>
    client.put<ApiResponse<Department>>(`/departments/${id}`, data),
  remove: (id: string) =>
    client.delete<ApiResponse<null>>(`/departments/${id}`),
  getCategories: (id: string) =>
    client.get<ApiResponse<Category[]>>(`/departments/${id}/categories`),
  createCategory: (id: string, data: Partial<Category>) =>
    client.post<ApiResponse<Category>>(`/departments/${id}/categories`, data),
};
