import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { ApiError } from '../api/errors.ts'
import { deferred } from '../test/deferred.ts'
import { useApiQuery } from './useApiQuery.ts'

function pendingRequest() {
  const { promise, resolve, reject } = deferred<string>()
  const load = vi.fn((_signal: AbortSignal) => promise)
  return { load, resolve, reject }
}

function renderQuery(load: (signal: AbortSignal) => Promise<string>) {
  return renderHook(({ load }) => useApiQuery(load), { initialProps: { load } })
}

test('a new request cancels the old one and ignores its late result', async () => {
  const first = pendingRequest()
  const second = pendingRequest()
  const { result, rerender } = renderQuery(first.load)

  rerender({ load: second.load })
  expect(first.load.mock.calls[0][0].aborted).toBe(true)
  await act(async () => second.resolve('new'))
  await act(async () => first.resolve('old'))

  expect(result.current).toMatchObject({ data: 'new', error: undefined, isLoading: false })
})

test('a late error of an old request is ignored', async () => {
  const first = pendingRequest()
  const second = pendingRequest()
  const { result, rerender } = renderQuery(first.load)

  rerender({ load: second.load })
  await act(async () => first.reject(new ApiError('Late', { kind: 'network' })))
  expect(result.current).toMatchObject({ error: undefined, isLoading: true })
  await act(async () => second.resolve('new'))

  expect(result.current).toMatchObject({ data: 'new', error: undefined, isLoading: false })
})

test('a cancelled request is never an error', async () => {
  const request = pendingRequest()
  const { result } = renderQuery(request.load)

  await act(async () => request.reject(new DOMException('Cancelled', 'AbortError')))

  expect(result.current).toMatchObject({ error: undefined, isLoading: true })
})

test('leaving the page cancels the request', () => {
  const request = pendingRequest()
  const { unmount } = renderQuery(request.load)

  unmount()

  expect(request.load.mock.calls[0][0].aborted).toBe(true)
})

test('keeps the previous data while loading, and retries only when asked', async () => {
  const error = new ApiError('Failed', { kind: 'http', status: 500 })
  const failing = vi.fn((_signal: AbortSignal): Promise<string> => Promise.reject(error))
  const first = pendingRequest()
  const { result, rerender } = renderQuery(first.load)
  await act(async () => first.resolve('previous'))

  rerender({ load: failing })
  expect(result.current).toMatchObject({ data: 'previous', isLoading: true })
  await waitFor(() => expect(result.current.error).toBe(error))
  expect(failing).toHaveBeenCalledTimes(1)

  failing.mockResolvedValueOnce('recovered')
  act(() => result.current.retry())
  expect(result.current).toMatchObject({ error: undefined, isLoading: true })
  await waitFor(() => expect(result.current.data).toBe('recovered'))
  expect(failing).toHaveBeenCalledTimes(2)
})
