import { apiClient } from './client'
import type { AttendanceRecord, AttendanceStatus } from './types'

export interface AttendancePayload {
  employeeId: string
  date: string
  checkIn?: string | null
  checkOut?: string | null
  status?: AttendanceStatus
  overtimeHours?: number
  remarks?: string | null
}

export const getAttendance = async (query?: {
  employeeId?: string
  from?: string
  to?: string
}): Promise<AttendanceRecord[]> => {
  const { data } = await apiClient.get<AttendanceRecord[]>('/attendance', {
    params: query,
  })
  return data
}

export const createAttendance = async (
  payload: AttendancePayload,
): Promise<AttendanceRecord> => {
  const { data } = await apiClient.post<AttendanceRecord>('/attendance', payload)
  return data
}

export const updateAttendance = async (
  id: string,
  payload: Partial<AttendancePayload>,
): Promise<AttendanceRecord> => {
  const { data } = await apiClient.put<AttendanceRecord>(`/attendance/${id}`, payload)
  return data
}

export const deleteAttendance = async (id: string): Promise<void> => {
  await apiClient.delete(`/attendance/${id}`)
}
