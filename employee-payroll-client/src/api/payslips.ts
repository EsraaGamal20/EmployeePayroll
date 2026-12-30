import { apiClient } from './client.ts'
import { employeePath } from './employees.ts'
import type { Payslip } from './types.ts'

/** @param month yyyy-MM */
export function getPayslip(employeeId: string, month: string, signal?: AbortSignal): Promise<Payslip> {
  return apiClient.get(`${employeePath(employeeId)}/payslip`, { query: { month }, signal })
}
