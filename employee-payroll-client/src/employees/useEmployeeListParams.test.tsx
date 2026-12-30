import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { expect, test, vi } from 'vitest'
import { useEmployeeListParams } from './useEmployeeListParams.ts'

function renderListParams(...addresses: string[]) {
  const onChange = vi.fn()
  const { result } = renderHook(
    () => ({ ...useEmployeeListParams(onChange), location: useLocation(), navigate: useNavigate() }),
    { wrapper: ({ children }) => <MemoryRouter initialEntries={addresses}>{children}</MemoryRouter> },
  )
  return { result, onChange }
}

test('replaces the address when it corrects the page, so Back does not return to the missing page', async () => {
  const { result, onChange } = renderListParams('/employees?search=first', '/employees?page=9')

  act(() => result.current.correctPage(3))
  expect(result.current.params.page).toBe(3)
  expect(onChange).not.toHaveBeenCalled()

  await act(async () => result.current.navigate(-1))
  expect(result.current.params).toMatchObject({ search: 'first', page: 1 })
})

test('ignores Clear without filters', () => {
  const { result, onChange } = renderListParams('/employees?page=2')
  const { location } = result.current

  act(() => result.current.clearFilters())

  expect(result.current.location).toBe(location)
  expect(onChange).not.toHaveBeenCalled()
})

test('changes correctPage when a new address shows the same list, so the page is checked again', () => {
  const { result } = renderListParams('/employees?page=9')
  const { correctPage } = result.current

  act(() => result.current.changePage(9))

  expect(result.current.correctPage).not.toBe(correctPage)
})
