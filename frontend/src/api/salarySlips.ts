import { apiClient } from './client'
import type { PaginationQuery, SalaryComponent, SalarySlip } from './types'

export interface SalarySlipPayload {
  employeeId: string
  periodStart: string
  periodEnd: string
  baseSalary: number
  allowances?: number
  overtimePay?: number
  bonuses?: number
  deductions?: number
  notes?: string | null
  components?: SalaryComponent[]
}

export const getSalarySlips = async (query?: PaginationQuery): Promise<SalarySlip[]> => {
  const { data } = await apiClient.get<SalarySlip[]>('/salary-slips', {
    params: query,
  })
  return data
}

export const createSalarySlip = async (payload: SalarySlipPayload): Promise<SalarySlip> => {
  const { data } = await apiClient.post<SalarySlip>('/salary-slips', payload)
  return data
}

export const getSalarySlipById = async (id: string): Promise<SalarySlip> => {
  const { data } = await apiClient.get<SalarySlip>(`/salary-slips/${id}`)
  return data
}

export const deleteSalarySlip = async (id: string): Promise<void> => {
  await apiClient.delete(`/salary-slips/${id}`)
}
