import { apiClient } from './client.ts'
import type { Employee, EmployeeListQuery, EmployeeRequest, PagedResult } from './types.ts'

const EMPLOYEES_PATH = '/api/employees'

/** The ID can come from the address bar, so it is encoded and cannot change the rest of the path. */
export function employeePath(id: string): string {
  return `${EMPLOYEES_PATH}/${encodeURIComponent(id)}`
}

export function listEmployees(query: EmployeeListQuery = {}, signal?: AbortSignal): Promise<PagedResult<Employee>> {
  const { search, department, status, page, pageSize } = query
  return apiClient.get(EMPLOYEES_PATH, { query: { search, department, status, page, pageSize }, signal })
}

export function getEmployee(id: string, signal?: AbortSignal): Promise<Employee> {
  return apiClient.get(employeePath(id), { signal })
}

export function createEmployee(employee: EmployeeRequest): Promise<Employee> {
  return apiClient.post(EMPLOYEES_PATH, employee)
}

export function updateEmployee(id: string, employee: EmployeeRequest): Promise<Employee> {
  return apiClient.put(employeePath(id), employee)
}

export function deleteEmployee(id: string): Promise<void> {
  return apiClient.delete(employeePath(id))
}
