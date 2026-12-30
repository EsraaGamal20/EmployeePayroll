import { describe, expect, test } from 'vitest'
import { getSessionStatus, logOut, saveSession } from '../auth/session.ts'
import { deferred } from '../test/deferred.ts'
import { fakeFetch, jsonResponse, problemResponse } from '../test/fakeFetch.ts'
import { TEST_SESSION } from '../test/session.ts'
import { logIn } from './auth.ts'
import { apiClient } from './client.ts'
import { createEmployee, deleteEmployee, getEmployee, listEmployees, updateEmployee } from './employees.ts'
import { getPayslip } from './payslips.ts'
import type { EmployeeRequest } from './types.ts'

const credentials = { email: 'admin@example.com', password: 'secret' }
const employee = {} as EmployeeRequest

function sentHeaders(fetchMock: ReturnType<typeof fakeFetch>) {
  return new Headers(fetchMock.mock.calls[0][1]?.headers)
}

describe('token', () => {
  test.each([
    ['listEmployees', () => listEmployees()],
    ['getEmployee', () => getEmployee('1')],
    ['createEmployee', () => createEmployee(employee)],
    ['updateEmployee', () => updateEmployee('1', employee)],
    ['deleteEmployee', () => deleteEmployee('1')],
    ['getPayslip', () => getPayslip('1', '2026-03')],
  ])('%s sends it in the header and not in the address', async (_, send) => {
    const fetchMock = fakeFetch(jsonResponse({}))

    await send()

    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer test-token')
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('test-token')
  })

  test('is left out when nobody is logged in', async () => {
    logOut()
    const fetchMock = fakeFetch(jsonResponse({}))

    await apiClient.get('/things')

    expect(sentHeaders(fetchMock).has('Authorization')).toBe(false)
  })

  test('is not sent after it expired', async () => {
    saveSession({ accessToken: 'old', expiresAt: '2020-01-01T00:00:00Z' })
    const fetchMock = fakeFetch(jsonResponse({}))

    await apiClient.get('/things')

    expect(sentHeaders(fetchMock).has('Authorization')).toBe(false)
  })

  test('login posts the credentials without a token', async () => {
    const fetchMock = fakeFetch(jsonResponse(TEST_SESSION))

    await expect(logIn(credentials)).resolves.toEqual(TEST_SESSION)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/auth/login')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe('{"email":"admin@example.com","password":"secret"}')
    expect(sentHeaders(fetchMock).has('Authorization')).toBe(false)
  })
})

describe('401', () => {
  test('ends the session and is still reported to the caller', async () => {
    fakeFetch(problemResponse(401, { title: 'Unauthorized' }))

    await expect(apiClient.get('/things')).rejects.toMatchObject({ kind: 'http', status: 401 })

    expect(getSessionStatus()).toBe('ended')
    expect(sessionStorage).toHaveLength(0)
  })

  test('for a wrong password leaves the session alone', async () => {
    fakeFetch(problemResponse(401, { detail: 'The email or password is incorrect.' }))

    await expect(logIn(credentials)).rejects.toMatchObject({ status: 401 })

    expect(getSessionStatus()).toBe('active')
  })

  test('that arrives late for an earlier session does not end the new one', async () => {
    const answer = deferred<Response>()
    fakeFetch().mockReturnValueOnce(answer.promise)
    const request = apiClient.get('/things')
    saveSession({ ...TEST_SESSION, accessToken: 'new-token' })

    answer.resolve(problemResponse(401, {}))

    await expect(request).rejects.toMatchObject({ status: 401 })
    expect(getSessionStatus()).toBe('active')
  })

  test('that arrives after logout does not change the reason', async () => {
    const answer = deferred<Response>()
    fakeFetch().mockReturnValueOnce(answer.promise)
    const request = apiClient.get('/things')
    logOut()

    answer.resolve(problemResponse(401, {}))

    await expect(request).rejects.toMatchObject({ status: 401 })
    expect(getSessionStatus()).toBe('loggedOut')
  })

  test.each([403, 404, 429, 500])('is the only status that ends the session, unlike %i', async (status) => {
    fakeFetch(problemResponse(status, {}))

    await expect(apiClient.get('/things')).rejects.toMatchObject({ status })

    expect(getSessionStatus()).toBe('active')
  })
})

test.each([
  ['42', 42],
  ['Wed, 30 Dec 2026 12:00:00 GMT', undefined],
  [undefined, undefined],
])('429 with Retry-After "%s" reports %s seconds and the message', async (header, retryAfterSeconds) => {
  const response = problemResponse(429, { detail: 'Too many login attempts.' })
  if (header) response.headers.set('Retry-After', header)
  fakeFetch(response)

  await expect(logIn(credentials)).rejects.toMatchObject({
    status: 429,
    message: 'Too many login attempts.',
    retryAfterSeconds,
  })
})
