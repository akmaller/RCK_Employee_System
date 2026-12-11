import { apiClient } from './client'
import type { AuthResponse, AuthUser } from './types'

export interface LoginPayload {
  username: string
  code?: string
  password: string
}

export const login = async (payload: LoginPayload): Promise<AuthResponse | { requiresTwoFactor: true }> => {
  const { data } = await apiClient.post<AuthResponse | { requiresTwoFactor: true }>('/auth/login', payload)
  return data
}

export const getCurrentUser = async (): Promise<AuthUser> => {
  const { data } = await apiClient.get<AuthUser>('/auth/me')
  return data
}

export const logoutSession = async (): Promise<void> => {
  await apiClient.post('/auth/logout')
}
