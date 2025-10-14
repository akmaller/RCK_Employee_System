import { apiClient } from './client'
import type { Employee, EmployeeDetail, Position } from './types'

export interface EmployeePayload {
  fullName: string
  birthPlace: string
  birthDate: string
  phoneNumber: string
  email?: string | null
  nationalId: string
  familyCardNumber: string
  maritalStatus: 'SINGLE' | 'MARRIED'
  spouseName?: string | null
  children?: Array<{ name: string; birthDate?: string }>
  startDate: string
  motherMaidenName: string
  bloodType?: string | null
  postalCode: string
  address?: string | null
}

const buildEmployeeFormData = (payload: Partial<EmployeePayload>, photo?: File | null) => {
  const formData = new FormData()

  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (key === 'children' && Array.isArray(value)) {
      formData.append(key, JSON.stringify(value))
      return
    }
    formData.append(key, String(value))
  })

  if (photo) {
    formData.append('photo', photo)
  }

  return formData
}

export const getEmployees = async (): Promise<Employee[]> => {
  const { data } = await apiClient.get<Employee[]>('/employees')
  return data
}

export const getEmployeeById = async (id: string): Promise<EmployeeDetail> => {
  const { data } = await apiClient.get<EmployeeDetail>(`/employees/${id}`)
  return data
}

export const createEmployee = async (payload: EmployeePayload, photo?: File | null): Promise<Employee> => {
  const formData = buildEmployeeFormData(payload, photo)
  const { data } = await apiClient.post<Employee>('/employees', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export const updateEmployee = async (
  id: string,
  payload: Partial<EmployeePayload>,
  photo?: File | null,
): Promise<Employee> => {
  const formData = buildEmployeeFormData(payload, photo)
  const { data } = await apiClient.put<Employee>(`/employees/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export const deleteEmployee = async (id: string): Promise<void> => {
  await apiClient.delete(`/employees/${id}`)
}

export const getPositions = async (): Promise<Position[]> => {
  const { data } = await apiClient.get<Position[]>('/positions')
  return data
}

export const createPosition = async (payload: {
  title: string
  description?: string | null
  responsibilities?: string | null
}) => {
  const { data } = await apiClient.post<Position>('/positions', payload)
  return data
}

export const updatePosition = async (
  id: string,
  payload: { title?: string; description?: string | null; responsibilities?: string | null },
) => {
  const { data } = await apiClient.put<Position>(`/positions/${id}`, payload)
  return data
}

export const deletePosition = async (id: string) => {
  await apiClient.delete(`/positions/${id}`)
}

export interface EmployeeImportSummary {
  total: number
  imported: number
  failed: number
  errors: Array<{ row: number; error: string }>
}

export const importEmployees = async (file: File): Promise<EmployeeImportSummary> => {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await apiClient.post<EmployeeImportSummary>('/employees/import', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return data
}

export const exportEmployees = async (): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/employees/export', {
    responseType: 'blob',
  })
  return response.data
}
