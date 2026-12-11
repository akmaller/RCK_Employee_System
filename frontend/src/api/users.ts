import { apiClient } from './client'
import type { AuthUser } from './types'
export interface SecurityProof {
  currentPassword: string
  code?: string
}
export interface UserPayload extends SecurityProof {
  username: string
  email: string
  fullName: string
  role: string
  password?: string
}
export const listUsers = async () =>
  (await apiClient.get<AuthUser[]>('/users')).data
export const getMyAccount = async () =>
  (await apiClient.get<AuthUser>('/users/me')).data
export const saveUser = async (id: string | null, data: UserPayload) =>
  (id
    ? await apiClient.put<AuthUser>(`/users/${id}`, data)
    : await apiClient.post<AuthUser>('/users', data)
  ).data
export const deleteUser = async (id: string, data: SecurityProof) => {
  await apiClient.delete(`/users/${id}`, { data })
}
export const setupTwoFactor = async (data: SecurityProof) =>
  (
    await apiClient.post<{ secret: string; uri: string }>(
      '/users/me/2fa/setup',
      data,
    )
  ).data
export const enableTwoFactor = async (data: SecurityProof) =>
  (
    await apiClient.post<{ recoveryCodes: string[] }>(
      '/users/me/2fa/enable',
      data,
    )
  ).data
export const disableTwoFactor = async (data: SecurityProof) => {
  await apiClient.post('/users/me/2fa/disable', data)
}
