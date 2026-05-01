import client from './client';
import type { ApiResponse, User } from '@inventory/shared';

export interface LoginDto { email: string; password: string; }
export interface AuthResponse { user: User; accessToken: string; refreshToken: string; }

export const authApi = {
  login: (data: LoginDto) =>
    client.post<ApiResponse<AuthResponse>>('/auth/login', data),
  logout: () =>
    client.post<ApiResponse<null>>('/auth/logout'),
  me: () =>
    client.get<ApiResponse<User>>('/auth/me'),
  refresh: () =>
    client.post<ApiResponse<{ accessToken: string }>>('/auth/refresh'),
};
