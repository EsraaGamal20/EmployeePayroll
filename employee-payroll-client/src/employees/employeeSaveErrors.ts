import { ApiError } from '../api/errors.ts'
import { NEW_EMPLOYEE, type EmployeeFieldErrors } from './employeeValidation.ts'

interface EmployeeSaveErrors {
  fields: EmployeeFieldErrors
  /** Validation messages that belong to no field of the form. */
  others: string[]
}

/** Finds the messages in a failed save that the user can act on. Both parts are empty if there are none. */
export function readSaveErrors(error: unknown): EmployeeSaveErrors {
  const fields: EmployeeFieldErrors = {}
  const others: string[] = []

  if (error instanceof ApiError && error.status === 409) {
    // A duplicate email is the only conflict the API reports when saving an employee.
    fields.email = error.problem?.detail ?? 'An employee with this email already exists.'
  } else if (error instanceof ApiError && error.status === 400) {
    for (const [name, messages] of Object.entries(error.problem?.errors ?? {})) {
      if (isField(name)) {
        fields[name] = messages.join(' ')
      } else {
        others.push(...messages)
      }
    }
  }

  return { fields, others }
}

function isField(name: string): name is keyof typeof NEW_EMPLOYEE {
  return Object.hasOwn(NEW_EMPLOYEE, name)
}
