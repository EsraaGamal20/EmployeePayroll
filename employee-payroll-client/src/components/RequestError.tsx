import type { ReactNode } from 'react'
import { ApiError } from '../api/errors.ts'
import { Alert } from './Alert.tsx'

interface RequestErrorProps {
  error: unknown
  /** What to do if there was no connection. */
  networkMessage: string
  /** What failed, for any other error. */
  message: string
  children?: ReactNode
}

/** Explains a failed request in plain words, without the technical message. */
export function RequestError({ error, networkMessage, message, children }: RequestErrorProps) {
  const apiError = error instanceof ApiError ? error : undefined
  const isNetworkError = apiError?.kind === 'network'
  const traceId = apiError?.problem?.traceId

  return (
    <Alert variant="error" title={isNetworkError ? 'Cannot reach the server' : 'Something went wrong'}>
      <p>{isNetworkError ? networkMessage : message}</p>
      {traceId && <p className="alert-reference">Reference for support: {traceId}</p>}
      {children}
    </Alert>
  )
}
