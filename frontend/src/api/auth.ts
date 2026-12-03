import client from './client';
import { User, AuthTokens, LoginPayload, RegisterPayload } from '../types';

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface UpdateProfilePayload {
  name?: string;
  currency?: string;
  dateFormat?: string;
}

export const login = (payload: LoginPayload) =>
  client.post<AuthResponse>('/auth/login', payload);

export const register = (payload: RegisterPayload) =>
  client.post<AuthResponse>('/auth/register', payload);

export const logout = () => client.post<{ message: string }>('/auth/logout');

export const refreshToken = (token: string) =>
  client.post<AuthTokens>('/auth/refresh', { refreshToken: token });

export const getMe = () => client.get<{ user: User }>('/auth/me');

export const updateProfile = (payload: UpdateProfilePayload) =>
  client.put<{ user: User }>('/auth/me', payload);
