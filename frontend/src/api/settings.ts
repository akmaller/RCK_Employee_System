import { apiClient } from './client'

export type CardOrientation = 'LANDSCAPE' | 'PORTRAIT'

export type EmployeeCardFieldKey =
  | 'fullName'
  | 'nationalId'
  | 'position'
  | 'startDate'
  | 'phoneNumber'
  | 'email'
  | 'bloodType'
  | 'address'

export interface AppSettings {
  id: string
  applicationName?: string | null
  applicationDescription?: string | null
  logoUrl?: string | null
  iconUrl?: string | null
  footerText?: string | null
  salarySlipSignature?: string | null
  directorName?: string | null
  treasurerName?: string | null
  employmentCertificateSignerName?: string | null
  employmentCertificateSignerPosition?: string | null
  employeeCardBackgroundUrl?: string | null
  employeeCardBackgroundBackUrl?: string | null
  employeeCardOrientation: CardOrientation
  employeeCardVisibleFields?: EmployeeCardFieldKey[] | null
  createdAt: string
  updatedAt: string
  adminAccount?: {
    username: string
    fullName?: string | null
  } | null
}

export const getAppSettings = async (): Promise<AppSettings | null> => {
  const { data } = await apiClient.get<AppSettings | null>('/settings')
  return data
}

export const updateAppSettings = async (payload: FormData): Promise<AppSettings> => {
  const { data } = await apiClient.put<AppSettings>('/settings', payload, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return data
}

export type AdminAccountPayload = {
  username: string
  password?: string
  fullName?: string | null
}

export const updateAdminAccount = async (payload: AdminAccountPayload) => {
  const { data } = await apiClient.put<{ message: string; adminAccount: { username: string; fullName: string | null } | null }>(
    '/settings/admin',
    payload,
  )
  return data
}

export const exportDatabase = async (): Promise<Blob> => {
  const { data } = await apiClient.get<Blob>('/settings/database/export', {
    responseType: 'blob',
  })
  return data
}

export const importDatabase = async (payload: FormData) => {
  const { data } = await apiClient.post<{ message: string }>('/settings/database/import', payload, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}
