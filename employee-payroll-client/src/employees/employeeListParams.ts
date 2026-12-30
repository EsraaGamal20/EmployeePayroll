import type { EmployeeStatus } from '../api/types.ts'
import { toStatus } from './employeeStatus.ts'

export interface EmployeeFilterValues {
  search: string
  department: string
  /** Undefined means all. */
  status: EmployeeStatus | undefined
}

export interface EmployeeListParams extends EmployeeFilterValues {
  page: number
}

export const NO_FILTERS: EmployeeFilterValues = { search: '', department: '', status: undefined }

export function hasFilters({ search, department, status }: EmployeeFilterValues): boolean {
  return search !== '' || department !== '' || status !== undefined
}

// The highest page the API accepts.
const MAX_PAGE = 21_474_836

/** Reads the list's state from the address. Anyone can edit an address, so invalid values become the defaults. */
export function readListParams(parameters: URLSearchParams): EmployeeListParams {
  return {
    search: parameters.get('search')?.trim() ?? '',
    department: parameters.get('department')?.trim() ?? '',
    status: toStatus(parameters.get('status')),
    page: toPage(parameters.get('page')),
  }
}

/** Leaves out default values to keep the address short. */
export function writeListParams({ search, department, status, page }: EmployeeListParams): URLSearchParams {
  const parameters = new URLSearchParams()
  if (search) parameters.set('search', search)
  if (department) parameters.set('department', department)
  if (status) parameters.set('status', status)
  if (page > 1) parameters.set('page', String(page))
  return parameters
}

function toPage(value: string | null): number {
  const page = value !== null && /^\d+$/.test(value) ? Number(value) : 1
  return page >= 1 && page <= MAX_PAGE ? page : 1
}
