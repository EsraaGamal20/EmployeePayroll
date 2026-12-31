import type { Employee, EmployeeRequest } from '../api/types.ts'
import { toStatus } from './employeeStatus.ts'

/** What the user typed. The salary stays text, so it is never rounded before it has been checked. */
export type EmployeeFormValues = Record<keyof EmployeeRequest, string>

export type EmployeeField = keyof EmployeeFormValues

export type EmployeeFieldErrors = Partial<Record<EmployeeField, string>>

type ValidationResult = { isValid: true; request: EmployeeRequest } | { isValid: false; errors: EmployeeFieldErrors }

/**
 * A limit of this frontend, not a business rule: the API accepts up to 9,999,999,999,999,999.99.
 * JavaScript numbers are only sure to keep 15 digits, so cents in larger amounts could change without notice.
 */
export const MAX_SALARY = 9_999_999_999_999.99

const EMAIL_PATTERN = /^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$/

export const NEW_EMPLOYEE: EmployeeFormValues = {
  fullName: '',
  email: '',
  jobTitle: '',
  department: '',
  hireDate: '',
  baseMonthlySalary: '',
  status: 'Active',
}

export function toFormValues(employee: Employee): EmployeeFormValues {
  const { fullName, email, jobTitle, department, hireDate, baseMonthlySalary, status } = employee
  return { fullName, email, jobTitle, department, hireDate, baseMonthlySalary: String(baseMonthlySalary), status }
}

/**
 * Applies the API's rules (EmployeeDetailsValidator) before sending, so the user gets quick feedback.
 * The API checks everything again.
 *
 * @param today yyyy-MM-dd
 */
export function validateEmployee(values: EmployeeFormValues, today: string): ValidationResult {
  const fullName = values.fullName.trim()
  const email = values.email.trim()
  const jobTitle = values.jobTitle.trim()
  const department = values.department.trim()
  const salary = values.baseMonthlySalary.trim()
  const status = toStatus(values.status)

  const errors: EmployeeFieldErrors = {}
  const addError = (field: EmployeeField, message: string | undefined) => {
    if (message) errors[field] = message
  }

  addError('fullName', checkText(fullName, 'full name', 100))
  addError('email', checkEmail(email))
  addError('jobTitle', checkText(jobTitle, 'job title', 100))
  addError('department', checkText(department, 'department', 100))
  addError('hireDate', checkHireDate(values.hireDate, today))
  addError('baseMonthlySalary', checkSalary(salary))

  if (!status) {
    return { isValid: false, errors: { ...errors, status: 'Choose Active or Inactive.' } }
  }
  if (Object.keys(errors).length > 0) {
    return { isValid: false, errors }
  }

  const request = { fullName, email, jobTitle, department, hireDate: values.hireDate, status }
  return { isValid: true, request: { ...request, baseMonthlySalary: Number(salary) } }
}

function checkText(text: string, name: string, maxLength: number): string | undefined {
  if (text === '') {
    return `Enter the ${name}.`
  }
  return checkLength(text, name, maxLength)
}

function checkLength(text: string, name: string, maxLength: number): string | undefined {
  return text.length > maxLength ? `The ${name} must be ${maxLength} characters or fewer.` : undefined
}

/** An empty email gets the same message as an invalid one. */
export function checkEmail(text: string): string | undefined {
  const email = text.trim()
  const tooLong = checkLength(email, 'email', 254)
  if (tooLong) {
    return tooLong
  }
  return EMAIL_PATTERN.test(email) ? undefined : 'Enter a valid email address, such as name@example.com.'
}

function checkHireDate(hireDate: string, today: string): string | undefined {
  if (hireDate === '') {
    return 'Enter the hire date.'
  }
  if (!isDate(hireDate)) {
    return 'Enter a valid date.'
  }
  // Dates in this format sort correctly as text.
  return hireDate > today ? 'The hire date cannot be in the future.' : undefined
}

function isDate(text: string): boolean {
  const date = new Date(text)
  // JavaScript turns February 30 into March 1, so compare the result with the input.
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text)
}

/** Checks the text itself, because converting it to a number first could already round it. */
function checkSalary(salary: string): string | undefined {
  if (salary === '') {
    return 'Enter the base monthly salary.'
  }

  // A comma is rejected and not guessed, because 12,500 means different amounts in different countries.
  const match = /^-?\d+(?:\.(\d+))?$/.exec(salary)
  if (!match) {
    return 'Enter only digits and a decimal point, such as 12500.50.'
  }
  if (salary.startsWith('-') || Number(salary) === 0) {
    return 'The salary must be greater than 0.'
  }

  // Like the API, this accepts 1000.500, which has the same value as 1000.5.
  const decimals = (match[1] ?? '').replace(/0+$/, '')
  if (decimals.length > 2) {
    return 'The salary must have at most two decimal places.'
  }
  return Number(salary) > MAX_SALARY ? 'The salary must be 9,999,999,999,999.99 or less.' : undefined
}
