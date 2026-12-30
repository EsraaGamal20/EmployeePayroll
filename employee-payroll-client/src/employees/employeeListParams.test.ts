import { expect, test } from 'vitest'
import { readListParams, writeListParams } from './employeeListParams.ts'

const defaults = { search: '', department: '', status: undefined, page: 1 }

test('reads every value and trims text', () => {
  const parameters = new URLSearchParams('search=+mona+&department=R%26D&status=Inactive&page=3')

  expect(readListParams(parameters)).toEqual({ search: 'mona', department: 'R&D', status: 'Inactive', page: 3 })
})

test.each([
  '',
  'status=active',
  'status=Unknown',
  'page=0',
  'page=-1',
  'page=1.5',
  'page=abc',
  'page=',
  'page=21474837',
  'page=99999999999999999999',
])('"%s" gives the defaults', (query) => {
  expect(readListParams(new URLSearchParams(query))).toEqual(defaults)
})

test('writes only values that differ from the defaults', () => {
  expect(writeListParams(defaults).toString()).toBe('')
  expect(writeListParams({ search: 'mona', department: 'R&D', status: 'Active', page: 2 }).toString()).toBe(
    'search=mona&department=R%26D&status=Active&page=2',
  )
})
