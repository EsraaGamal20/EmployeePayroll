import { describe, expect, test, vi } from 'vitest'
import { fakeFetch, jsonResponse, problemResponse } from '../test/fakeFetch.ts'
import { apiClient } from './client.ts'
import { ApiError, isAbortError } from './errors.ts'

async function getError(request: Promise<unknown>): Promise<unknown> {
  try {
    await request
  } catch (error) {
    return error
  }
  throw new Error('The request should have failed.')
}

async function getApiError(request: Promise<unknown>): Promise<ApiError> {
  const error = await getError(request)
  if (!(error instanceof ApiError)) {
    throw new Error(`Expected an ApiError, not ${String(error)}.`)
  }
  return error
}

describe('requests', () => {
  test('uses the configured address without parameters or a body', async () => {
    const fetchMock = fakeFetch(jsonResponse({ ok: true }))

    await expect(apiClient.get('/things')).resolves.toEqual({ ok: true })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/things')
    expect(init?.method).toBe('GET')
    expect(init?.body).toBeUndefined()
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false)
  })

  test('accepts a base address with a trailing slash', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/')
    const fetchMock = fakeFetch(jsonResponse({}))

    await apiClient.get('/things')

    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/things')
  })

  test('explains a missing base address and sends nothing', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    const fetchMock = fakeFetch(jsonResponse({}))

    await expect(apiClient.get('/things')).rejects.toThrow('VITE_API_BASE_URL is not set')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('encodes query values, keeps zero, and leaves out missing and empty ones', async () => {
    const fetchMock = fakeFetch(jsonResponse({}))

    await apiClient.get('/things', { query: { name: 'R&D + Ops é', count: 0, missing: undefined, empty: '' } })

    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/things?name=R%26D+%2B+Ops+%C3%A9&count=0')
  })

  test.each(['post', 'put'] as const)('%s sends JSON and keeps numbers as numbers', async (method) => {
    const fetchMock = fakeFetch(jsonResponse({}))

    await apiClient[method]('/things', { salary: 12500.55 })

    const init = fetchMock.mock.calls[0][1]
    expect(init?.method).toBe(method.toUpperCase())
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
    expect(init?.body).toBe('{"salary":12500.55}')
  })

  test('delete accepts 204 without a body', async () => {
    const fetchMock = fakeFetch(new Response(null, { status: 204 }))

    await expect(apiClient.delete('/things/1')).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE')
  })
})

describe('error responses', () => {
  test('400 keeps the validation messages of every field', async () => {
    const errors = { fullName: ["'Full Name' must not be empty."], '': ['The body is invalid.'] }
    fakeFetch(problemResponse(400, { title: 'One or more validation errors occurred.', errors }))

    const error = await getApiError(apiClient.post('/things', {}))

    expect(error).toMatchObject({ kind: 'http', status: 400, message: 'One or more validation errors occurred.' })
    expect(error.problem?.errors).toEqual(errors)
  })

  test.each([
    [404, 'Not Found', "Employee '1' was not found."],
    [409, 'Conflict', 'An employee with this email already exists.'],
  ])('%i uses the detail as its message', async (status, title, detail) => {
    fakeFetch(problemResponse(status, { title, detail }))

    const error = await getApiError(apiClient.get('/things'))

    expect(error).toMatchObject({ kind: 'http', status, message: detail })
  })

  test('500 keeps the trace ID', async () => {
    fakeFetch(problemResponse(500, { title: 'An error occurred while processing your request.' }))

    const error = await getApiError(apiClient.get('/things'))

    expect(error).toMatchObject({
      status: 500,
      message: 'An error occurred while processing your request.',
      problem: { traceId: '00-abc-01' },
    })
  })

  test.each([
    ['HTML', '<h1>Bad Gateway</h1>'],
    ['an empty body', ''],
    ['a JSON list', '["error"]'],
    ['unrelated JSON', '{"message":"error"}'],
  ])('an error with %s still has its status', async (_, body) => {
    fakeFetch(new Response(body, { status: 502 }))

    const error = await getApiError(apiClient.delete('/things/1'))

    expect(error).toMatchObject({ kind: 'http', status: 502, message: 'The server returned an error (502).' })
    expect(error.problem).toBeUndefined()
  })

  test('error fields of an unexpected type are ignored', async () => {
    fakeFetch(problemResponse(400, { title: 'Bad Request', detail: 5, errors: { fullName: 'not a list' } }))

    const error = await getApiError(apiClient.get('/things'))

    expect(error.problem).toEqual({ title: 'Bad Request', status: 400, traceId: '00-abc-01' })
  })

  test.each([
    ['HTML', '<!doctype html>'],
    ['nothing', ''],
  ])('a successful response with %s instead of JSON is an error', async (_, body) => {
    fakeFetch(new Response(body, { status: 200 }))

    const error = await getApiError(apiClient.get('/things'))

    expect(error).toMatchObject({ kind: 'invalidResponse', status: 200 })
  })
})

describe('no response', () => {
  test('a lost connection is an ApiError and is not retried', async () => {
    const fetchMock = fakeFetch()

    const error = await getApiError(apiClient.get('/things'))

    expect(error).toMatchObject({ kind: 'network', status: undefined, message: 'Cannot reach the server.' })
    expect(error.cause).toBeInstanceOf(TypeError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('a connection lost while reading the body is an ApiError', async () => {
    const response = jsonResponse({})
    vi.spyOn(response, 'text').mockRejectedValue(new TypeError('terminated'))
    fakeFetch(response)

    const error = await getApiError(apiClient.get('/things'))

    expect(error.kind).toBe('network')
  })
})

describe('cancelled requests', () => {
  // Behaves like the browser: the pending call fails with the signal's reason.
  function pendingUntilAborted(signal: AbortSignal | null | undefined): Promise<never> {
    return new Promise((_, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason))
    })
  }

  test.each([
    ['the default reason', undefined],
    ['a custom reason', new Error('Outdated')],
  ])('cancelling with %s gives an AbortError, not an ApiError', async (_, reason) => {
    fakeFetch().mockImplementation((_url, init) => pendingUntilAborted(init?.signal))
    const controller = new AbortController()

    const request = getError(apiClient.get('/things', { signal: controller.signal }))
    controller.abort(reason)
    const error = await request

    expect(error).not.toBeInstanceOf(ApiError)
    expect(isAbortError(error)).toBe(true)
  })

  test('cancelling while the body is read gives an AbortError', async () => {
    const controller = new AbortController()
    const response = jsonResponse({})
    vi.spyOn(response, 'text').mockImplementation(() => pendingUntilAborted(controller.signal))
    fakeFetch(response)

    const request = getError(apiClient.get('/things', { signal: controller.signal }))
    await vi.waitFor(() => expect(response.text).toHaveBeenCalled())
    controller.abort()

    expect(isAbortError(await request)).toBe(true)
  })

  test('other errors are not mistaken for a cancelled request', () => {
    expect(isAbortError(new ApiError('Cannot reach the server.', { kind: 'network' }))).toBe(false)
    expect(isAbortError(new TypeError('Failed to fetch'))).toBe(false)
    expect(isAbortError(undefined)).toBe(false)
  })
})
