import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useNotification } from './useNotification.ts'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

function renderNotification(initialValue?: string) {
  const { result, unmount } = renderHook(() => useNotification(initialValue))
  return { value: () => result.current[0], show: (value?: string) => act(() => result.current[1](value)), unmount }
}

test('a notification disappears exactly 10 seconds after it was shown', () => {
  const { value, show } = renderNotification()
  wait(5_000)
  show('Saved')

  wait(9_999)
  expect(value()).toBe('Saved')
  wait(1)
  expect(value()).toBeUndefined()
})

test('one that is there from the start disappears too', () => {
  const { value } = renderNotification('Saved')

  wait(9_999)
  expect(value()).toBe('Saved')
  wait(1)
  expect(value()).toBeUndefined()
})

test.each(['Second', 'First'])('a new notification "%s" gets its own 10 seconds', (second) => {
  const { value, show } = renderNotification()
  show('First')
  wait(6_000)
  show(second)
  expect(vi.getTimerCount()).toBe(1)

  // The first one would have disappeared after 4 more seconds.
  wait(9_999)
  expect(value()).toBe(second)
  wait(1)
  expect(value()).toBeUndefined()
})

test('dismissing clears the timer, so it cannot dismiss a later notification', () => {
  const { value, show } = renderNotification()
  show('First')
  wait(8_000)

  show(undefined)
  expect(value()).toBeUndefined()
  expect(vi.getTimerCount()).toBe(0)

  show('Second')
  wait(9_999)
  expect(value()).toBe('Second')
})

test('several notifications have independent timers', () => {
  const first = renderNotification()
  const second = renderNotification()
  first.show('First')
  wait(4_000)
  second.show('Second')

  wait(6_000)
  expect(first.value()).toBeUndefined()
  expect(second.value()).toBe('Second')
  wait(4_000)
  expect(second.value()).toBeUndefined()
})

test('leaving the page clears the timer', () => {
  const { unmount } = renderNotification('Saved')
  expect(vi.getTimerCount()).toBe(1)

  unmount()

  expect(vi.getTimerCount()).toBe(0)
})
