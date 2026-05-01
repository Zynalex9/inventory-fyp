import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../store/authStore';

export const useAuth = () => {
  const { user, isAuthenticated, setAuth, clearAuth } = useAuthStore();

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    const { user: u, accessToken } = res.data.data;
    setAuth(u, accessToken);
    return u;
  }, [setAuth]);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    clearAuth();
  }, [clearAuth]);

  const { data: meData } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authApi.me(),
    enabled: isAuthenticated,
    retry: false,
  });

  return { user: meData?.data.data ?? user, isAuthenticated, login, logout };
};
