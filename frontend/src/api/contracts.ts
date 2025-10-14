import { apiClient } from './client'
import type { Contract } from './types'

export interface ContractPayload {
  employeeId: string
  positionId: string
  salary: number
  currency?: string
  startDate: string
  endDate: string
  notes?: string | null
}

export const getContracts = async (): Promise<Contract[]> => {
  const { data } = await apiClient.get<Contract[]>('/contracts')
  return data
}

export const createContract = async (payload: ContractPayload): Promise<Contract> => {
  const { data } = await apiClient.post<Contract>('/contracts', payload)
  return data
}

export const getContractById = async (id: string): Promise<Contract> => {
  const { data } = await apiClient.get<Contract>(`/contracts/${id}`)
  return data
}

export const deleteContract = async (id: string): Promise<void> => {
  await apiClient.delete(`/contracts/${id}`)
}
