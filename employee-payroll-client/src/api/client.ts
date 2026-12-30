import { ApiError, isAbortError, toProblemDetails } from './errors.ts'

type QueryParameters = Record<string, string | number | undefined>

interface RequestOptions {
  query?: QueryParameters
  body?: unknown
  signal?: AbortSignal
}

/**
 * The only place that calls `fetch`. A failed request throws an `ApiError`.
 * A cancelled one throws an `AbortError`, see `isAbortError`. Nothing is retried.
 */
export const apiClient = {
  async get<T>(path: string, options: Pick<RequestOptions, 'query' | 'signal'> = {}): Promise<T> {
    return readJson<T>(await send('GET', path, options))
  },

  async post<T>(path: string, body: unknown): Promise<T> {
    return readJson<T>(await send('POST', path, { body }))
  },

  async put<T>(path: string, body: unknown): Promise<T> {
    return readJson<T>(await send('PUT', path, { body }))
  },

  /** Expects 204 No Content, so there is no result. */
  async delete(path: string): Promise<void> {
    await send('DELETE', path)
  },
}

interface SuccessfulResponse {
  status: number
  text: string
}

async function send(
  method: string,
  path: string,
  { query, body, signal }: RequestOptions = {},
): Promise<SuccessfulResponse> {
  const url = buildUrl(path, query)
  const headers: Record<string, string> = { Accept: 'application/json, application/problem+json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  let response: Response
  let text: string
  try {
    response = await fetch(url, { method, headers, body: JSON.stringify(body), signal })
    // Inside the try block, because the connection can also fail or be cancelled while the body is read.
    text = await response.text()
  } catch (error) {
    // A signal can be aborted with any reason, so callers always get the same error.
    if (signal?.aborted || isAbortError(error)) {
      throw new DOMException('The request was cancelled.', 'AbortError')
    }

    throw new ApiError('Cannot reach the server.', { kind: 'network', cause: error })
  }

  if (!response.ok) {
    const problem = toProblemDetails(parseJson(text))
    throw new ApiError(
      problem?.detail ?? problem?.title ?? `The server returned an error (${response.status}).`,
      { kind: 'http', status: response.status, problem },
    )
  }

  return { status: response.status, text }
}

function buildUrl(path: string, query: QueryParameters = {}): string {
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  if (!baseUrl) {
    throw new Error('VITE_API_BASE_URL is not set. See .env.example.')
  }

  const parameters = new URLSearchParams()
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      parameters.set(name, String(value))
    }
  }

  const queryString = parameters.toString()
  return baseUrl.replace(/\/+$/, '') + path + (queryString && `?${queryString}`)
}

// The JSON is trusted to match T, because the types mirror the API's contracts.
function readJson<T>({ status, text }: SuccessfulResponse): T {
  const json = parseJson(text)
  if (json === undefined) {
    throw new ApiError('The server sent an unexpected response.', { kind: 'invalidResponse', status })
  }

  return json as T
}

/** Returns undefined, which JSON cannot contain, if the text is not JSON. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
