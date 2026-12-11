export type MaritalStatus = 'SINGLE' | 'MARRIED'
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE' | 'SICK'

export interface AuthResponse {
  user: AuthUser
  token?: string
}

export interface AuthUser {
  id: string
  username: string
  email: string | null
  twoFactorEnabled: boolean
  fullName: string
  role: string
}

export interface Position {
  id: string
  title: string
  description?: string | null
  responsibilities?: string | null
  createdAt: string
  updatedAt: string
  _count?: {
    employees: number
  }
}

export interface EmployeeChild {
  name: string
  birthDate?: string
}

export interface Employee {
  id: string
  fullName: string
  birthPlace: string
  birthDate: string
  phoneNumber: string
  email?: string | null
  nationalId: string
  familyCardNumber: string
  maritalStatus: MaritalStatus
  spouseName?: string | null
  children: EmployeeChild[]
  startDate: string
  motherMaidenName: string
  bloodType?: string | null
  postalCode: string
  address?: string | null
  positionId?: string | null
  position?: Position | null
  activeContract?: EmployeeActiveContract | null
  photoUrl?: string | null
  createdAt: string
  updatedAt: string
  salarySlips?: SalarySlip[]
}

export interface EmployeeActiveContract {
  id: string
  positionId: string | null
  positionTitle: string | null
  startDate: string
  endDate: string
}

export interface Contract {
  id: string
  contractCode: string
  employeeId: string
  positionId: string
  salary: number
  currency: string
  startDate: string
  endDate: string
  notes?: string | null
  createdAt: string
  updatedAt: string
  employee?: Employee
  position?: Position
  signedByUser?: AuthUser | null
}

export type SalaryComponentType =
  | 'ALLOWANCE'
  | 'BONUS'
  | 'DEDUCTION'
  | 'OVERTIME'
  | 'OTHER'

export interface SalaryComponent {
  label: string
  amount: number
  type: SalaryComponentType
}

export interface SalarySlip {
  id: string
  slipNumber: string
  employeeId: string
  periodStart: string
  periodEnd: string
  baseSalary: number
  allowances: number
  overtimePay: number
  bonuses: number
  deductions: number
  netSalary: number
  additionalInfo: SalaryComponent[]
  notes?: string | null
  includeBpjsHealth: boolean
  includeBpjsLabor: boolean
  includeTax: boolean
  bpjsHealthContribution: number
  bpjsLaborContribution: number
  pph21Withholding: number
  createdAt: string
  updatedAt: string
  employee?: {
    id: string
    fullName: string
    nationalId?: string | null
    position?: Position | null
  }
}

export interface AttendanceRecord {
  id: string
  employeeId: string
  date: string
  checkIn?: string | null
  checkOut?: string | null
  status: AttendanceStatus
  overtimeHours: number
  remarks?: string | null
  createdAt: string
  updatedAt: string
  employee?: Pick<Employee, 'id' | 'fullName' | 'position'>
}

export interface PaginationQuery {
  employeeId?: string
  month?: string
  from?: string
  to?: string
}

export interface EmployeeDetail extends Employee {
  contracts: Contract[]
  salarySlips: SalarySlip[]
  attendanceRecords: AttendanceRecord[]
}
