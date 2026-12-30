import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ApiError } from '../api/errors.ts'
import { LoadError } from './LoadError.tsx'

test('a network error says that the server cannot be reached', () => {
  render(<LoadError error={new ApiError('Technical', { kind: 'network' })} onRetry={vi.fn()} />)

  expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server')
})

test('a server error shows its reference but no technical text', () => {
  const problem = { title: 'Technical', traceId: '00-abc-01' }
  render(<LoadError error={new ApiError('Technical', { kind: 'http', status: 500, problem })} onRetry={vi.fn()} />)

  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  expect(screen.getByRole('alert')).toHaveTextContent('Reference for support: 00-abc-01')
  expect(screen.queryByText(/Technical/)).not.toBeInTheDocument()
})

test('an unexpected error is shown in general terms and can be retried', async () => {
  const onRetry = vi.fn()
  render(<LoadError error={new Error('Technical')} onRetry={onRetry} />)

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(onRetry).toHaveBeenCalledTimes(1)
  expect(screen.queryByText(/Technical|Reference/)).not.toBeInTheDocument()
})
