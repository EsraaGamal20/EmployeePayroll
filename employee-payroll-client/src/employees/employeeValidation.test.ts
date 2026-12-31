import { describe, expect, test } from 'vitest'
import { mona } from '../test/employees.ts'
import { MAX_SALARY, NEW_EMPLOYEE, toFormValues, validateEmployee, type EmployeeFormValues } from './employeeValidation.ts'

const TODAY = '2026-03-15'
const valid = toFormValues(mona)

function errorsOf(changes: Partial<EmployeeFormValues>) {
  const result = validateEmployee({ ...valid, ...changes }, TODAY)
  return result.isValid ? {} : result.errors
}

function requestOf(changes: Partial<EmployeeFormValues>) {
  const result = validateEmployee({ ...valid, ...changes }, TODAY)
  if (!result.isValid) {
    throw new Error(`Should be valid: ${JSON.stringify(result.errors)}`)
  }
  return result.request
}

test('a new form reports every missing field at once', () => {
  const result = validateEmployee(NEW_EMPLOYEE, TODAY)

  expect(result).toEqual({
    isValid: false,
    errors: {
      fullName: 'Enter the full name.',
      email: 'Enter a valid email address, such as name@example.com.',
      jobTitle: 'Enter the job title.',
      department: 'Enter the department.',
      hireDate: 'Enter the hire date.',
      baseMonthlySalary: 'Enter the base monthly salary.',
    },
  })
})

test('valid values become the request, with trimmed text and a numeric salary', () => {
  const request = requestOf({
    fullName: '  Mona Hassan ',
    email: ' Mona@Example.com ',
    jobTitle: ' Engineer ',
    department: ' R&D ',
    baseMonthlySalary: ' 12500.50 ',
  })

  expect(request).toEqual({
    fullName: 'Mona Hassan',
    email: 'Mona@Example.com',
    jobTitle: 'Engineer',
    department: 'R&D',
    hireDate: '2024-02-29',
    baseMonthlySalary: 12500.5,
    status: 'Active',
  })
})

describe('text', () => {
  test.each(['fullName', 'jobTitle', 'department'] as const)('%s accepts 100 characters without outer spaces', (field) => {
    expect(requestOf({ [field]: ` ${'a'.repeat(100)} ` })[field]).toBe('a'.repeat(100))
    expect(errorsOf({ [field]: 'a'.repeat(101) })[field]).toMatch('100 characters or fewer')
    expect(errorsOf({ [field]: '   ' })[field]).toMatch(/^Enter the/)
  })
})

describe('email', () => {
  // The accepted and rejected addresses of the API's own tests, plus unusual ones its pattern accepts.
  test.each([
    'mona.hassan+payroll@mail.example.co.uk',
    "o'brien@example.com",
    '  Mona@Example.com  ',
    'a@b.c',
    'a@b..c',
    `${'a'.repeat(242)}@example.com`,
  ])('accepts "%s"', (email) => {
    expect(errorsOf({ email })).toEqual({})
  })

  test.each(['mona', 'mona@', '@example.com', 'mona@example', 'mona@@example.com', 'mona hassan@example.com'])(
    'rejects "%s"',
    (email) => {
      expect(errorsOf({ email }).email).toMatch('Enter a valid email address')
    },
  )

  test('rejects 255 characters', () => {
    expect(errorsOf({ email: `${'a'.repeat(243)}@example.com` }).email).toMatch('254 characters or fewer')
  })
})

describe('hire date', () => {
  test.each(['2026-03-15', '2026-03-14', '2024-02-29'])('accepts %s', (hireDate) => {
    expect(requestOf({ hireDate }).hireDate).toBe(hireDate)
  })

  test.each(['2026-03-16', '2027-01-01'])('rejects the future date %s', (hireDate) => {
    expect(errorsOf({ hireDate }).hireDate).toBe('The hire date cannot be in the future.')
  })

  // Browsers without a date picker allow any text.
  test.each(['2025-02-29', '2025-13-01', '15/03/2025', '2025-3-1', 'today'])('rejects "%s"', (hireDate) => {
    expect(errorsOf({ hireDate }).hireDate).toBe('Enter a valid date.')
  })
})

describe('salary', () => {
  test.each([
    ['0.01', 0.01],
    ['1', 1],
    ['12500.5', 12500.5],
    ['12500.55', 12500.55],
    ['1000.500', 1000.5],
    ['9999999999999.99', 9_999_999_999_999.99],
  ])('accepts %s', (baseMonthlySalary, expected) => {
    expect(requestOf({ baseMonthlySalary }).baseMonthlySalary).toBe(expected)
  })

  test.each(['0', '0.00', '-0.01', '-5'])('rejects %s, which is not above 0', (baseMonthlySalary) => {
    expect(errorsOf({ baseMonthlySalary }).baseMonthlySalary).toBe('The salary must be greater than 0.')
  })

  test.each(['1000.555', '0.001', '9999999999999.991', '1.00000000000000000001'])(
    'rejects %s instead of rounding it',
    (baseMonthlySalary) => {
      expect(errorsOf({ baseMonthlySalary }).baseMonthlySalary).toBe('The salary must have at most two decimal places.')
    },
  )

  test.each(['10000000000000', '10000000000000.00', '9999999999999999.99', '9'.repeat(400)])(
    'rejects %s, which is above the maximum',
    (baseMonthlySalary) => {
      expect(errorsOf({ baseMonthlySalary }).baseMonthlySalary).toMatch('9,999,999,999,999.99 or less')
    },
  )

  test.each(['12,500.50', '12.500,50', '12 500', '1e5', '.5', '5.', '+5', '0x10', 'abc', 'Infinity'])(
    'rejects "%s" instead of guessing its meaning',
    (baseMonthlySalary) => {
      expect(errorsOf({ baseMonthlySalary }).baseMonthlySalary).toMatch('Enter only digits')
    },
  )

  test('every accepted amount is sent exactly as typed', () => {
    const maxCents = Math.round(MAX_SALARY * 100)
    for (let i = 0; i < 5000; i++) {
      // The highest amounts, and others spread over the whole range.
      const cents = i % 2 ? maxCents - i : Math.floor((maxCents / 5000) * i) + 1
      const digits = String(cents).padStart(3, '0')
      const typed = `${digits.slice(0, -2)}.${digits.slice(-2)}`

      const sent = JSON.stringify(requestOf({ baseMonthlySalary: typed }).baseMonthlySalary)

      expect(Number(sent).toFixed(2)).toBe(typed)
      expect(sent).toBe(typed.replace(/\.?0+$/, ''))
    }
  })
})

test.each(['', 'active', 'Unknown'])('status rejects "%s"', (status) => {
  expect(errorsOf({ status })).toEqual({ status: 'Choose Active or Inactive.' })
})

test('an employee fills the form without changing any value', () => {
  expect(toFormValues(mona)).toEqual({
    fullName: 'Mona Hassan',
    email: 'mona@example.com',
    jobTitle: 'Engineer',
    department: 'R&D',
    hireDate: '2024-02-29',
    baseMonthlySalary: '12500.5',
    status: 'Active',
  })
})

test('a stored salary above the maximum cannot be saved back by accident', () => {
  // As parsed from the API's JSON, where the cents are already lost.
  const parsed = JSON.parse('9999999999999999.99') as number

  const { baseMonthlySalary } = toFormValues({ ...mona, baseMonthlySalary: parsed })

  expect(errorsOf({ baseMonthlySalary }).baseMonthlySalary).toMatch('or less')
})
