import { RequestError } from './RequestError.tsx'

interface LoadErrorProps {
  error: unknown
  onRetry: () => void
}

export function LoadError({ error, onRetry }: LoadErrorProps) {
  return (
    <RequestError
      error={error}
      networkMessage="Check your connection, then try again."
      message="The data could not be loaded. Try again in a moment."
    >
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </RequestError>
  )
}
