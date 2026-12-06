import { apiFetch } from '@/shared/api/client';
import type { AuthUser } from '@/shared/types/auth.types';

interface LoginResponse {
  success: boolean;
  user: AuthUser;
  token: string;
}

interface MeResponse {
  success: boolean;
  user: AuthUser;
}

export function loginRequest(username: string, password: string) {
  return apiFetch<LoginResponse>('/api/pos/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function fetchMe() {
  return apiFetch<MeResponse>('/api/pos/auth/me');
}

export function logoutRequest() {
  return apiFetch<{ success: boolean }>('/api/pos/auth/logout', {
    method: 'POST',
  });
}
