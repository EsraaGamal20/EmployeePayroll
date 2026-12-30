import type { EmployeeStatus } from '../api/types.ts'

/** Returns undefined if the text is not a status the API knows. */
export function toStatus(value: string | null): EmployeeStatus | undefined {
  return value === 'Active' || value === 'Inactive' ? value : undefined
}
