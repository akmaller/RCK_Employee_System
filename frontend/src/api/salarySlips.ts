import { apiClient } from './client'
import type { PaginationQuery, SalaryComponent, SalarySlip } from './types'

export interface SalarySlipImportSummary {
  total: number
  imported: number
  failed: number
  errors: Array<{ row: number; error: string }>
}

export interface SalarySlipImportResult {
  summary: SalarySlipImportSummary
  partial: boolean
}

export interface SalarySlipGenerationDetail {
  employeeId: string
  employeeName: string
  status: 'generated' | 'overwritten' | 'skipped'
  reason?: string
  slipId?: string
  slipNumber?: string
}

export interface SalarySlipGenerationResult {
  month: string
  periodStart: string
  periodEnd: string
  totalEmployees: number
  generated: number
  overwritten: number
  skippedExisting: number
  skippedNoContract: number
  details: SalarySlipGenerationDetail[]
}

export interface SalarySlipPayload {
  employeeId: string
  periodStart: string
  periodEnd: string
  baseSalary: number
  allowances?: number
  overtimePay?: number
  bonuses?: number
  deductions?: number
  includeBpjsHealth?: boolean
  includeBpjsLabor?: boolean
  includeTax?: boolean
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

export const generateSalarySlips = async (payload: {
  month: string
  employeeIds?: string[]
  overwriteExisting?: boolean
}): Promise<SalarySlipGenerationResult> => {
  const { data } = await apiClient.post<SalarySlipGenerationResult>('/salary-slips/generate', payload)
  return data
}

export const getSalarySlipById = async (id: string): Promise<SalarySlip> => {
  const { data } = await apiClient.get<SalarySlip>(`/salary-slips/${id}`)
  return data
}

export const deleteSalarySlip = async (id: string): Promise<void> => {
  await apiClient.delete(`/salary-slips/${id}`)
}

export const exportSalarySlipsCsv = async (query?: PaginationQuery) => {
  const response = await apiClient.get<Blob>('/salary-slips/export', {
    params: query,
    responseType: 'blob',
  })

  const disposition = response.headers['content-disposition']
  let filename = `salary-slips-${query?.month ?? new Date().toISOString().slice(0, 10)}.csv`
  if (disposition) {
    const match = /filename="?([^"]+)"?/.exec(disposition)
    if (match?.[1]) {
      filename = decodeURIComponent(match[1])
    }
  }

  return { blob: response.data, filename }
}

export const importSalarySlipsCsv = async (file: File): Promise<SalarySlipImportResult> => {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiClient.post<SalarySlipImportSummary>('/salary-slips/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    validateStatus: (status) => (status >= 200 && status < 300) || status === 207,
  })

  return {
    summary: response.data,
    partial: response.status === 207,
  }
}
