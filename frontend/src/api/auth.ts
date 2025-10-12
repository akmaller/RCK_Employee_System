import { apiClient } from './client'
import type { AuthResponse } from './types'

export interface LoginPayload {
  username: string
  password: string
}

export const login = async (payload: LoginPayload): Promise<AuthResponse> => {
  const { data } = await apiClient.post<AuthResponse>('/auth/login', payload)
  return data
}
