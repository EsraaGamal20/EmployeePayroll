import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import type { Employee } from '../api/types.ts'
import { deferred } from '../test/deferred.ts'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch, problemResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'

const ali: Employee = { ...mona, id: '0190-2', fullName: 'Ali Samir', email: 'ali@example.com' }

const deleted = () => new Response(null, { status: 204 })
const dialog = () => screen.getByRole('dialog')
const dialogButton = (name: string) => within(dialog()).getByRole('button', { name })
const results = () => screen.getByRole('region', { name: 'Results' })

/** The method and address of all requests so far, without the part they share. */
function requests(fetchMock: ReturnType<typeof fakeFetch>): string[] {
  return fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${String(url).replace('http://api.test/api/employees', '')}`)
}

/** Opens the list with Ali and Mona, then the dialog for Mona. */
async function openDialog(...responses: Response[]) {
  const fetchMock = fakeFetch(pageOf([ali, mona]), ...responses)
  const app = renderApp('/employees')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Mona Hassan' }))
  return { ...app, fetchMock }
}

describe('confirmation', () => {
  test('names the employee, warns, and starts on Cancel', async () => {
    const { fetchMock } = await openDialog()

    expect(dialog()).toHaveAccessibleName('Delete Mona Hassan?')
    expect(dialog()).toHaveAccessibleDescription('This permanently deletes the employee and cannot be undone.')
    expect(dialogButton('Cancel')).toHaveFocus()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('cancel sends nothing and returns the focus to the button', async () => {
    const { fetchMock } = await openDialog()

    await userEvent.click(dialogButton('Cancel'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Mona Hassan' })).toHaveFocus()
    expect(requests(fetchMock)).toEqual(['GET ?page=1&pageSize=10'])
  })

  test('works with the keyboard alone', async () => {
    const { fetchMock } = await openDialog(deleted(), pageOf([ali]))

    await userEvent.tab()
    expect(dialogButton('Delete')).toHaveFocus()
    await userEvent.keyboard('{Enter}')

    expect(await screen.findByText('Mona Hassan was deleted.')).toBeInTheDocument()
    expect(requests(fetchMock)[1]).toBe('DELETE /0190-1')
  })
})

describe('success', () => {
  test('refreshes the same list, says so and moves the focus to the results', async () => {
    const fetchMock = fakeFetch(
      pageOf([ali, mona], { page: 2, totalCount: 12, totalPages: 2 }),
      deleted(),
      pageOf([ali], { page: 2, totalCount: 11, totalPages: 2 }),
    )
    const { address } = renderApp('/employees?search=a&department=R%26D&status=Active&page=2')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Mona Hassan' }))

    await userEvent.click(dialogButton('Delete'))
    await waitFor(() => expect(screen.queryByText('Mona Hassan')).not.toBeInTheDocument())

    const list = 'GET ?search=a&department=R%26D&status=Active&page=2&pageSize=10'
    expect(requests(fetchMock)).toEqual([list, 'DELETE /0190-1', list])
    expect(address()).toBe('/employees?search=a&department=R%26D&status=Active&page=2')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Mona Hassan was deleted.')).toHaveAttribute('role', 'status')
    expect(screen.getByText('Ali Samir')).toBeInTheDocument()
    expect(results()).toHaveFocus()
  })

  test('deleting the only employee on the last page shows the page before it', async () => {
    const fetchMock = fakeFetch(
      pageOf([mona], { page: 2, totalCount: 11, totalPages: 2 }),
      deleted(),
      pageOf([], { page: 2, totalCount: 10, totalPages: 1 }),
      pageOf([ali], { page: 1, totalCount: 10, totalPages: 1 }),
    )
    const { address } = renderApp('/employees?status=Active&page=2')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Mona Hassan' }))

    await userEvent.click(dialogButton('Delete'))
    await screen.findByText('Ali Samir')

    expect(address()).toBe('/employees?status=Active')
    expect(requests(fetchMock).at(-1)).toBe('GET ?status=Active&page=1&pageSize=10')
    expect(screen.getByText('Mona Hassan was deleted.')).toBeInTheDocument()
    expect(results()).toHaveFocus()
  })
})

test('while deleting it shows progress, ignores further clicks and stays open', async () => {
  const answer = deferred<Response>()
  const { fetchMock } = await openDialog()
  fetchMock.mockReturnValueOnce(answer.promise).mockResolvedValueOnce(pageOf([ali]))

  await userEvent.dblClick(dialogButton('Delete'))
  await userEvent.click(dialogButton('Delete'))
  await userEvent.click(dialogButton('Cancel'))

  expect(within(dialog()).getByRole('status')).toHaveTextContent('Deleting…')
  expect(dialogButton('Delete')).toHaveAttribute('aria-disabled', 'true')
  expect(requests(fetchMock)).toEqual(['GET ?page=1&pageSize=10', 'DELETE /0190-1'])

  answer.resolve(deleted())
  expect(await screen.findByText('Mona Hassan was deleted.')).toBeInTheDocument()
})

describe('failure', () => {
  test('404 explains that the employee is gone and refreshes the list', async () => {
    const { fetchMock } = await openDialog(
      problemResponse(404, { title: 'Not Found', detail: "Employee '0190-1' was not found." }),
      pageOf([ali]),
    )

    await userEvent.click(dialogButton('Delete'))

    expect(await screen.findByText(/^Mona Hassan no longer exists\..*The list is being refreshed\.$/)).toHaveAttribute(
      'role',
      'status',
    )
    await waitFor(() => expect(screen.queryByRole('row', { name: /Mona Hassan/ })).not.toBeInTheDocument())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(results()).toHaveFocus()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  test.each([
    ['409 shows the reason', () => problemResponse(409, { title: 'Conflict', detail: 'The reason.' }), 'The reason.'],
    ['409 without a reason is explained', () => problemResponse(409, { title: 'Conflict' }), 'conflicts with the current data'],
    ['500 shows a reference', () => problemResponse(500, { title: 'Internal text' }), 'Reference for support: 00-abc-01'],
    ['a lost connection is explained', () => undefined, 'Cannot reach the server'],
  ])('%s, keeps the employee and can be retried', async (_, response, message) => {
    const failure = response()
    const { fetchMock } = await openDialog(...(failure ? [failure] : []))

    await userEvent.click(dialogButton('Delete'))

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByText(/Internal text|Failed to fetch/)).not.toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Mona Hassan/, hidden: true })).toBeInTheDocument()
    expect(dialogButton('Delete')).toHaveFocus()
    expect(fetchMock).toHaveBeenCalledTimes(2)

    fetchMock.mockResolvedValueOnce(deleted()).mockResolvedValueOnce(pageOf([ali]))
    await userEvent.click(dialogButton('Delete'))

    expect(await screen.findByText('Mona Hassan was deleted.')).toBeInTheDocument()
    expect(requests(fetchMock).slice(1)).toEqual(['DELETE /0190-1', 'DELETE /0190-1', 'GET ?page=1&pageSize=10'])
  })

  test('a cancelled request is not shown as an error', async () => {
    const { fetchMock } = await openDialog()
    fetchMock.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'))

    await userEvent.click(dialogButton('Delete'))

    await waitFor(() => expect(dialogButton('Delete')).toHaveAttribute('aria-disabled', 'false'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('an error does not reappear for the next employee', async () => {
    await openDialog(problemResponse(500, {}))
    await userEvent.click(dialogButton('Delete'))
    await screen.findByRole('alert')

    await userEvent.click(dialogButton('Cancel'))
    await userEvent.click(screen.getByRole('button', { name: 'Delete Ali Samir' }))

    expect(dialog()).toHaveAccessibleName('Delete Ali Samir?')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
