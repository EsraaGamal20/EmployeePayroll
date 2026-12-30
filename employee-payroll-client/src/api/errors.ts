import type { ProblemDetails } from './types.ts'

/**
 * - `network`: no response, for example because the server is down or CORS blocked the request.
 * - `http`: the server answered with an error status.
 * - `invalidResponse`: the status was successful, but the body was not JSON.
 */
export type ApiErrorKind = 'network' | 'http' | 'invalidResponse'

interface ApiErrorOptions {
  kind: ApiErrorKind
  status?: number
  problem?: ProblemDetails
  retryAfterSeconds?: number
  cause?: unknown
}

/** Any failed request, except a cancelled one. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  /** Undefined if there was no response. */
  readonly status: number | undefined
  /** Undefined if the server did not send the API's error format. */
  readonly problem: ProblemDetails | undefined
  /** How long to wait after a 429. Undefined if the browser hides the header, as it does if the API is on another origin. */
  readonly retryAfterSeconds: number | undefined

  constructor(message: string, { kind, status, problem, retryAfterSeconds, cause }: ApiErrorOptions) {
    super(message, { cause })
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.problem = problem
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** True if the request was cancelled. That is not a failure, so it must not be shown to the user. */
export function isAbortError(error: unknown): boolean {
  return isRecord(error) && error.name === 'AbortError'
}

/** Reads an error body. A proxy may send something else, so only fields of the expected type are kept. */
export function toProblemDetails(body: unknown): ProblemDetails | undefined {
  if (!isRecord(body)) {
    return undefined
  }

  const problem: ProblemDetails = {}
  if (typeof body.type === 'string') problem.type = body.type
  if (typeof body.title === 'string') problem.title = body.title
  if (typeof body.status === 'number') problem.status = body.status
  if (typeof body.detail === 'string') problem.detail = body.detail
  if (typeof body.traceId === 'string') problem.traceId = body.traceId
  if (isFieldErrors(body.errors)) problem.errors = body.errors

  return Object.keys(problem).length > 0 ? problem : undefined
}

function isFieldErrors(value: unknown): value is Record<string, string[]> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (messages) => Array.isArray(messages) && messages.every((message) => typeof message === 'string'),
    )
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
