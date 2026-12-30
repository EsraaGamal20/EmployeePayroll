// These types mirror the API's JSON. A field is optional only if the API can leave it out.

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  /** When the token stops working, as an ISO date and time. */
  expiresAt: string
}

export type EmployeeStatus = 'Active' | 'Inactive'

/** Body for creating an employee, and for replacing all of an employee's details. */
export interface EmployeeRequest {
  fullName: string
  email: string
  jobTitle: string
  department: string
  /** yyyy-MM-dd */
  hireDate: string
  baseMonthlySalary: number
  status: EmployeeStatus
}

export interface Employee extends EmployeeRequest {
  id: string
}

export interface EmployeeListQuery {
  /** Any part of the full name. */
  search?: string
  /** The whole department name. */
  department?: string
  status?: EmployeeStatus
  /** Starts at 1. */
  page?: number
  pageSize?: number
}

export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface PayslipItem {
  name: string
  amount: number
}

export interface Payslip {
  employeeId: string
  employeeName: string
  /** yyyy-MM */
  month: string
  baseSalary: number
  allowances: PayslipItem[]
  totalAllowances: number
  grossSalary: number
  incomeTax: number
  socialInsurance: number
  otherDeductions: PayslipItem[]
  totalOtherDeductions: number
  netSalary: number
}

/** The API's error format (RFC 7807). */
export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  traceId?: string
  /** Validation messages by camelCase field name. An empty name means the request as a whole. */
  errors?: Record<string, string[]>
}
