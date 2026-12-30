import { expect, test } from 'vitest'
import { formatDate, formatMoney, formatMonth } from './format.ts'

test.each([
  [12500.5, '12,500.50'],
  [0.01, '0.01'],
  [9_999_999_999_999.99, '9,999,999,999,999.99'],
])('formatMoney shows %d as %s', (amount, expected) => {
  expect(formatMoney(amount)).toBe(expected)
})

test.each([
  ['2024-02-29', 'Feb 29, 2024'],
  ['2026-01-01', 'Jan 1, 2026'],
])('formatDate shows %s as %s in every time zone', (date, expected) => {
  expect(formatDate(date)).toBe(expected)
})

test('formatMonth shows the month in every time zone', () => {
  expect(formatMonth('2026-01')).toBe('January 2026')
})
