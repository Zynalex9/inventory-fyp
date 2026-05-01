import client from './client';
import type { ApiResponse, User } from '@inventory/shared';

export interface CreateUserDto {
  username: string;
  email: string;
  password: string;
  fullName: string;
  roleName: string;
}

export interface DepartmentPermission {
  departmentId: string;
  departmentName: string;
  permissionType: string;
}

export const usersApi = {
  getAll: () =>
    client.get<ApiResponse<User[]>>('/users'),
  getById: (id: string) =>
    client.get<ApiResponse<User>>(`/users/${id}`),
  create: (data: CreateUserDto) =>
    client.post<ApiResponse<User>>('/users', data),
  update: (id: string, data: Partial<CreateUserDto> & { isActive?: boolean }) =>
    client.put<ApiResponse<User>>(`/users/${id}`, data),
  remove: (id: string) =>
    client.delete<ApiResponse<null>>(`/users/${id}`),
  getPermissions: (id: string) =>
    client.get<ApiResponse<DepartmentPermission[]>>(`/users/${id}/permissions`),
  grantPermission: (id: string, data: { departmentId: string; permissionType: string }) =>
    client.post<ApiResponse<null>>(`/users/${id}/permissions`, data),
  revokePermission: (id: string, deptId: string) =>
    client.delete<ApiResponse<null>>(`/users/${id}/permissions/${deptId}`),
};
