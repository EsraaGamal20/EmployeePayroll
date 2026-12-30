import { useCallback, useEffect, useState } from 'react'
import { ApiError, isAbortError } from '../api/errors.ts'

interface ApiQuery<T> {
  /** The latest successful result. While a new one loads, this is still the previous one. */
  data: T | undefined
  error: unknown
  isLoading: boolean
  retry: () => void
}

interface Outcome<T> {
  load: (signal: AbortSignal) => Promise<T>
  attempt: number
  data: T | undefined
  error: unknown
}

/**
 * Loads data when the component appears and whenever `load` changes, so `load` must come from `useCallback`.
 * An outdated request is cancelled, and its result or error is ignored.
 */
export function useApiQuery<T>(load: (signal: AbortSignal) => Promise<T>): ApiQuery<T> {
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<Outcome<T>>()

  useEffect(() => {
    const controller = new AbortController()

    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setOutcome({ load, attempt, data, error: undefined })
        }
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) {
          return
        }
        if (!(error instanceof ApiError)) {
          // A mistake in the code or setup. The user only sees a general message, so log the details.
          console.error(error)
        }
        setOutcome((previous) => ({ load, attempt, data: previous?.data, error }))
      },
    )

    return () => controller.abort()
  }, [load, attempt])

  // Derived, so there is never a render that shows an old result as current.
  const isLoading = outcome?.load !== load || outcome.attempt !== attempt
  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  return { data: outcome?.data, error: isLoading ? undefined : outcome.error, isLoading, retry }
}
