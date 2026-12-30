import { expect, test } from 'vitest'
import { fakeFetch, jsonResponse } from '../test/fakeFetch.ts'
import { createEmployee, deleteEmployee, getEmployee, listEmployees, updateEmployee } from './employees.ts'
import { getPayslip } from './payslips.ts'
import type { Employee, EmployeeRequest, PagedResult, Payslip } from './types.ts'

const request: EmployeeRequest = {
  fullName: 'Mona Hassan',
  email: 'mona@example.com',
  jobTitle: 'Engineer',
  department: 'R&D',
  hireDate: '2024-02-29',
  baseMonthlySalary: 12500.55,
  status: 'Active',
}
const employee: Employee = { id: '0190-1', ...request }

test('listEmployees sends every filter', async () => {
  const page: PagedResult<Employee> = { items: [employee], page: 2, pageSize: 5, totalCount: 6, totalPages: 2 }
  const fetchMock = fakeFetch(jsonResponse(page))

  const result = await listEmployees({ search: 'mona', department: 'R&D', status: 'Active', page: 2, pageSize: 5 })

  expect(result).toEqual(page)
  expect(fetchMock.mock.calls[0][0]).toBe(
    'http://api.test/api/employees?search=mona&department=R%26D&status=Active&page=2&pageSize=5',
  )
  expect(fetchMock.mock.calls[0][1]?.method).toBe('GET')
})

test('listEmployees without filters leaves the defaults to the API', async () => {
  const fetchMock = fakeFetch(jsonResponse({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 }))

  await listEmployees()

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/employees')
})

test('getEmployee requests one employee', async () => {
  const fetchMock = fakeFetch(jsonResponse(employee))

  await expect(getEmployee('0190-1')).resolves.toEqual(employee)

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/employees/0190-1')
  expect(fetchMock.mock.calls[0][1]?.method).toBe('GET')
})

test('an ID cannot change the rest of the address', async () => {
  const fetchMock = fakeFetch(jsonResponse(employee))

  await getEmployee('../health?x=1')

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/employees/..%2Fhealth%3Fx%3D1')
})

test('createEmployee posts the employee and returns the saved one', async () => {
  const fetchMock = fakeFetch(jsonResponse(employee, 201))

  await expect(createEmployee(request)).resolves.toEqual(employee)

  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('http://api.test/api/employees')
  expect(init?.method).toBe('POST')
  expect(init?.body).toBe(
    '{"fullName":"Mona Hassan","email":"mona@example.com","jobTitle":"Engineer","department":"R&D",' +
      '"hireDate":"2024-02-29","baseMonthlySalary":12500.55,"status":"Active"}',
  )
})

test('updateEmployee puts all details to the employee', async () => {
  const fetchMock = fakeFetch(jsonResponse(employee))

  await expect(updateEmployee('0190-1', request)).resolves.toEqual(employee)

  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('http://api.test/api/employees/0190-1')
  expect(init?.method).toBe('PUT')
  expect(init?.body).toBe(JSON.stringify(request))
})

test('deleteEmployee deletes the employee and returns nothing', async () => {
  const fetchMock = fakeFetch(new Response(null, { status: 204 }))

  await expect(deleteEmployee('0190-1')).resolves.toBeUndefined()

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/employees/0190-1')
  expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE')
})

test('getPayslip requests the month', async () => {
  const payslip: Payslip = {
    employeeId: '0190-1',
    employeeName: 'Mona Hassan',
    month: '2026-03',
    baseSalary: 18000.55,
    allowances: [{ name: 'Housing', amount: 1000 }],
    totalAllowances: 1000,
    grossSalary: 19000.55,
    incomeTax: 1400.06,
    socialInsurance: 500,
    otherDeductions: [{ name: 'Health plan', amount: 50 }],
    totalOtherDeductions: 50,
    netSalary: 17050.49,
  }
  const fetchMock = fakeFetch(jsonResponse(payslip))

  await expect(getPayslip('0190-1', '2026-03')).resolves.toEqual(payslip)

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/employees/0190-1/payslip?month=2026-03')
  expect(fetchMock.mock.calls[0][1]?.method).toBe('GET')
})

test.each([
  ['listEmployees', (signal: AbortSignal) => listEmployees({}, signal)],
  ['getEmployee', (signal: AbortSignal) => getEmployee('1', signal)],
  ['getPayslip', (signal: AbortSignal) => getPayslip('1', '2026-03', signal)],
])('%s can be cancelled', async (_, send) => {
  const fetchMock = fakeFetch(jsonResponse({}))
  const { signal } = new AbortController()

  await send(signal)

  expect(fetchMock.mock.calls[0][1]?.signal).toBe(signal)
})
