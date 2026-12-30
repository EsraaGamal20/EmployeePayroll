import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Pagination } from './Pagination.tsx'

function renderPagination(page: number, totalPages: number) {
  const onPageChange = vi.fn<(page: number) => void>()
  render(<Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />)
  return onPageChange
}

const previous = () => screen.getByRole('button', { name: 'Previous' })
const next = () => screen.getByRole('button', { name: 'Next' })

test('a middle page can go both ways', async () => {
  const onPageChange = renderPagination(2, 3)
  expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 2 of 3')

  await userEvent.click(previous())
  await userEvent.click(next())

  expect(onPageChange.mock.calls).toEqual([[1], [3]])
})

test.each([
  ['first', 1, previous, next],
  ['last', 3, next, previous],
])('the %s page blocks only one direction and keeps its button focusable', async (_, page, blocked, available) => {
  const onPageChange = renderPagination(page, 3)

  await userEvent.click(blocked())

  expect(onPageChange).not.toHaveBeenCalled()
  expect(blocked()).toHaveAttribute('aria-disabled', 'true')
  expect(blocked()).toHaveFocus()
  expect(available()).toHaveAttribute('aria-disabled', 'false')
})

test.each([
  [5, 3, 3],
  [2, 0, 1],
])('page %i of %i goes back to page %i', async (page, totalPages, expected) => {
  const onPageChange = renderPagination(page, totalPages)

  await userEvent.click(previous())

  expect(onPageChange).toHaveBeenCalledWith(expected)
  expect(next()).toHaveAttribute('aria-disabled', 'true')
})

test.each([0, 1])('nothing is shown for %i pages', (totalPages) => {
  renderPagination(1, totalPages)

  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})
