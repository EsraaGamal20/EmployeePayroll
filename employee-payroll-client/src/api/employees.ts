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

/**
 * The department of every employee, with duplicates. The API has no list of departments, so the employees are
 * the only source. It returns at most 100 of them per page.
 */
export async function listDepartments(signal?: AbortSignal): Promise<string[]> {
  const departments: string[] = []
  let page = 1
  let totalPages: number
  do {
    const result = await listEmployees({ page, pageSize: 100 }, signal)
    departments.push(...result.items.map((employee) => employee.department))
    totalPages = result.totalPages
    page++
  } while (page <= totalPages)
  return departments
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
