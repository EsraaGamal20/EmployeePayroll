import { expect, test } from 'vitest'
import { loginAddress, readReturnTo } from './returnTo.ts'

test.each([
  '/employees',
  '/employees/new',
  '/employees?search=R%26D+a&status=Active&page=2',
  '/employees/0190-1/payslip?month=2026-03#total',
])('%s survives the login page', (destination) => {
  const { pathname, search } = new URL(loginAddress(destination), 'http://app.test')

  expect(pathname).toBe('/login')
  expect(readReturnTo(search)).toBe(destination)
})

test.each([
  ['another site', 'https://example.com/employees'],
  ['another site without a scheme', '//example.com'],
  ['a backslash that browsers read as a slash', '/\\example.com'],
  ['two backslashes', '\\\\example.com'],
  ['a hidden tab', '/\t/example.com'],
  ['a hidden line break', '/\n/example.com'],
  ['another site after removing dots', '/.//example.com'],
  ['another site after removing a folder', '/employees/..//example.com'],
  ['a script', 'javascript:alert(1)'],
  ['a script after a space', ' javascript:alert(1)'],
  ['a login in the address', '//localhost@example.com'],
  ['an unreadable address', '//['],
  ['a relative path', 'employees'],
  ['nothing', ''],
  ['the login page', '/login?returnTo=%2Flogin'],
  ['the login page in capitals', '/LOGIN'],
])('%s is replaced by the employee list', (_, destination) => {
  expect(readReturnTo(new URL(loginAddress(destination), 'http://app.test').search)).toBe('/employees')
})

test('without a destination, login opens the employee list', () => {
  expect(readReturnTo('')).toBe('/employees')
})
