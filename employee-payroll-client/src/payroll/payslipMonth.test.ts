import { expect, test } from 'vitest'
import { isMonth } from './payslipMonth.ts'

test.each(['2026-03', '2025-12', '1999-01', '0202-03', '2099-01', '9999-12'])('accepts %s', (month) => {
  expect(isMonth(month)).toBe(true)
})

test.each([null, '', '2026-13', '2026-00', '2026-3', '2026-03-01', '0000-01', '12026-03', ' 2026-03', '2026/03', 'March'])(
  'rejects "%s"',
  (month) => {
    expect(isMonth(month)).toBe(false)
  },
)
