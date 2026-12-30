import { vi } from 'vitest'

/** Replaces `fetch` for the current test. Without a response, a call fails like a lost connection. */
export function fakeFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'))
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response)
  }

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export function problemResponse(status: number, problem: object): Response {
  return new Response(JSON.stringify({ status, traceId: '00-abc-01', ...problem }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}
