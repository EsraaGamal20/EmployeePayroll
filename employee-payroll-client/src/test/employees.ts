import type { Employee, PagedResult } from '../api/types.ts'
import { jsonResponse } from './fakeFetch.ts'

export const mona: Employee = {
  id: '0190-1',
  fullName: 'Mona Hassan',
  email: 'mona@example.com',
  jobTitle: 'Engineer',
  department: 'R&D',
  hireDate: '2024-02-29',
  baseMonthlySalary: 12500.5,
  status: 'Active',
}

export function pageOf(items: Employee[], page: Partial<PagedResult<Employee>> = {}): Response {
  return jsonResponse({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, ...page })
}
