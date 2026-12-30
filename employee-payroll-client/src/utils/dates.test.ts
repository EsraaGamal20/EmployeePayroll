import { afterEach, expect, test, vi } from 'vitest'
import { getCurrentMonth, getToday } from './dates.ts'

afterEach(() => {
  vi.useRealTimers()
})

// These times are written in local time, so one of them is on another UTC day wherever the tests run, except in UTC.
test.each([
  [new Date(2026, 0, 5, 0, 0, 1), '2026-01-05'],
  [new Date(2026, 11, 31, 23, 59, 59), '2026-12-31'],
])('today is the local date', (now, expected) => {
  vi.useFakeTimers({ now })

  expect(getToday()).toBe(expected)
  expect(getCurrentMonth()).toBe(expected.slice(0, 7))
})
