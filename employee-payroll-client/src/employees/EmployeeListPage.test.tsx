import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Employee } from '../api/types.ts'
import { deferred } from '../test/deferred.ts'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch, problemResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'

const ali: Employee = { ...mona, id: '0190-2', fullName: 'Ali Samir', email: 'ali@example.com', status: 'Inactive' }

/** The query strings of all requests so far. */
function requests(fetchMock: ReturnType<typeof fakeFetch>): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url).replace('http://api.test/api/employees?', ''))
}

const nameFilter = () => screen.getByRole('searchbox', { name: 'Name' })
const departmentFilter = () => screen.getByRole('searchbox', { name: 'Department' })
const statusFilter = () => screen.getByRole('combobox', { name: 'Status' })

describe('list', () => {
  test('shows loading, then every detail of each employee', async () => {
    const fetchMock = fakeFetch(pageOf([ali, mona]))
    renderApp('/employees')
    expect(screen.getByText('Loading employees…')).toBeInTheDocument()

    const row = await screen.findByRole('row', { name: /Mona Hassan/ })

    expect(within(row).getByRole('rowheader')).toHaveTextContent('Mona Hassan')
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      'mona@example.com',
      'Engineer',
      'R&D',
      'Feb 29, 2024',
      '12,500.50',
      'Active',
      'EditPayslipDelete',
    ])
    expect(within(screen.getByRole('row', { name: /Ali Samir/ })).getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByText('Showing 1–2 of 2')).toBeInTheDocument()
    expect(screen.queryByText('Loading employees…')).not.toBeInTheDocument()
    expect(requests(fetchMock)).toEqual(['page=1&pageSize=10'])
  })

  test('card labels on small screens match the column headers', async () => {
    fakeFetch(pageOf([mona]))
    renderApp('/employees')

    const row = await screen.findByRole('row', { name: /Mona Hassan/ })

    const labels = within(row).getAllByRole('cell').map((cell) => cell.dataset.label)
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(['Full name', ...labels]).toEqual(headers)
  })

  test.each([
    ['Edit Mona Hassan', '/employees/0190-1/edit', 'Edit employee'],
    ['Payslip for Mona Hassan', '/employees/0190-1/payslip', 'Payslip'],
  ])('the action "%s" opens %s', async (name, expectedAddress, title) => {
    fakeFetch(pageOf([mona]))
    const { address } = renderApp('/employees')

    await userEvent.click(await screen.findByRole('link', { name }))

    // Without the month that the payslip page adds.
    expect(address().split('?')[0]).toBe(expectedAddress)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
  })

  test('an empty list suggests adding an employee', async () => {
    fakeFetch(pageOf([], { totalPages: 0 }))
    renderApp('/employees')

    expect(await screen.findByRole('heading', { name: 'No employees yet' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  test('filters without a match say so', async () => {
    fakeFetch(pageOf([], { totalPages: 0 }))
    renderApp('/employees?department=R')

    expect(await screen.findByRole('heading', { name: 'No matching employees' })).toBeInTheDocument()
  })
})

describe('filters', () => {
  test('the address sets the filters and the request', async () => {
    const fetchMock = fakeFetch(pageOf([mona], { page: 2, totalCount: 11, totalPages: 2 }))
    renderApp('/employees?search=mona&department=R%26D&status=Active&page=2')

    await screen.findByText('Showing 11–11 of 11')

    expect(nameFilter()).toHaveValue('mona')
    expect(departmentFilter()).toHaveValue('R&D')
    expect(statusFilter()).toHaveValue('Active')
    expect(requests(fetchMock)).toEqual(['search=mona&department=R%26D&status=Active&page=2&pageSize=10'])
  })

  test('typing sends one request after a pause and goes back to page 1', async () => {
    const fetchMock = fakeFetch(pageOf([ali], { page: 2, totalCount: 11, totalPages: 2 }), pageOf([mona]))
    const { address } = renderApp('/employees?page=2')
    await screen.findByText('Ali Samir')

    await userEvent.type(nameFilter(), 'mona ')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await screen.findByText('Mona Hassan')

    expect(requests(fetchMock)).toEqual(['page=2&pageSize=10', 'search=mona&page=1&pageSize=10'])
    expect(address()).toBe('/employees?search=mona')
    expect(nameFilter()).toHaveValue('mona ')
  })

  test('department and status are added to the other filters', async () => {
    const fetchMock = fakeFetch(pageOf([ali, mona]), pageOf([mona]), pageOf([]))
    const { address } = renderApp('/employees?search=a')
    await screen.findByText('Ali Samir')

    await userEvent.type(departmentFilter(), 'R&D')
    // Not the address, which changes before the page has the new filters.
    await screen.findByText('Showing 1–1 of 1')
    expect(address()).toBe('/employees?search=a&department=R%26D')
    await userEvent.selectOptions(statusFilter(), 'Inactive')
    await screen.findByText('No matching employees')

    expect(address()).toBe('/employees?search=a&department=R%26D&status=Inactive')
    expect(requests(fetchMock).at(-1)).toBe('search=a&department=R%26D&status=Inactive&page=1&pageSize=10')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  test('old results stay visible, marked as updating, until new ones arrive', async () => {
    const fetchMock = fakeFetch(pageOf([ali, mona]))
    renderApp('/employees')
    await screen.findByText('Ali Samir')
    const next = deferred<Response>()
    fetchMock.mockReturnValueOnce(next.promise)

    await userEvent.selectOptions(statusFilter(), 'Active')

    expect(screen.getByText('Updating…')).toBeInTheDocument()
    expect(screen.getByText('Ali Samir')).toBeInTheDocument()
    next.resolve(pageOf([mona]))
    await screen.findByText('Showing 1–1 of 1')
    expect(screen.queryByText('Ali Samir')).not.toBeInTheDocument()
  })

  test('clear removes every filter and text that was not sent yet', async () => {
    const fetchMock = fakeFetch(pageOf([mona]), pageOf([ali, mona]))
    const { address } = renderApp('/employees?status=Active')
    await screen.findByText('Mona Hassan')

    await userEvent.type(nameFilter(), 'mo')
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await screen.findByText('Ali Samir')
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(address()).toBe('/employees')
    expect(nameFilter()).toHaveValue('')
    expect(statusFilter()).toHaveValue('')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('back and forward restore the filters and the results', async () => {
    const fetchMock = fakeFetch(pageOf([ali, mona]), pageOf([mona]), pageOf([ali, mona]), pageOf([mona]))
    const { goBack, goForward } = renderApp('/employees')
    await screen.findByText('Showing 1–2 of 2')
    await userEvent.type(nameFilter(), 'mona')
    await screen.findByText('Showing 1–1 of 1')

    await goBack()
    await screen.findByText('Showing 1–2 of 2')
    expect(nameFilter()).toHaveValue('')

    await goForward()
    await screen.findByText('Showing 1–1 of 1')
    expect(nameFilter()).toHaveValue('mona')
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })
})

// The router changes the address before React renders the page with it. Inside act() React waits with rendering,
// so the second change always happens in that gap.
describe('a filter changed before the page shows the previous change', () => {
  const both = 'search=a&department=R%26D&status=Inactive'

  afterEach(() => {
    vi.useRealTimers()
  })

  async function openSecondPage(initialAddress = '/employees?search=a&page=2') {
    const fetchMock = fakeFetch(pageOf([ali], { page: 2, totalCount: 11, totalPages: 2 }))
    const app = renderApp(initialAddress)
    await screen.findByText('Ali Samir')
    fetchMock.mockImplementation(async () => pageOf([mona]))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    return { ...app, fetchMock }
  }

  const changeStatus = (value: string) => fireEvent.change(statusFilter(), { target: { value } })
  const finishTyping = () => vi.advanceTimersByTime(300)

  test('changing the status keeps the department', async () => {
    const { address, goBack, fetchMock } = await openSecondPage()
    fireEvent.change(departmentFilter(), { target: { value: 'R&D' } })

    await act(async () => {
      finishTyping()
      await vi.waitUntil(() => address() === '/employees?search=a&department=R%26D')
      expect(fetchMock).toHaveBeenCalledTimes(1)
      changeStatus('Inactive')
    })
    vi.useRealTimers()
    await screen.findByText('Mona Hassan')

    expect(address()).toBe(`/employees?${both}`)
    expect(departmentFilter()).toHaveValue('R&D')
    expect(statusFilter()).toHaveValue('Inactive')
    expect(requests(fetchMock)).toEqual(['search=a&page=2&pageSize=10', `${both}&page=1&pageSize=10`])

    await goBack()
    expect(address()).toBe('/employees?search=a&department=R%26D')
    expect(departmentFilter()).toHaveValue('R&D')
    expect(statusFilter()).toHaveValue('')
  })

  test('changing the department keeps the status', async () => {
    const { address, fetchMock } = await openSecondPage()
    fireEvent.change(departmentFilter(), { target: { value: 'R&D' } })

    await act(async () => {
      changeStatus('Inactive')
      await vi.waitUntil(() => address() === '/employees?search=a&status=Inactive')
      expect(fetchMock).toHaveBeenCalledTimes(1)
      finishTyping()
    })
    vi.useRealTimers()
    await screen.findByText('Mona Hassan')

    expect(address()).toBe(`/employees?${both}`)
    expect(departmentFilter()).toHaveValue('R&D')
    expect(statusFilter()).toHaveValue('Inactive')
    expect(requests(fetchMock)).toEqual(['search=a&page=2&pageSize=10', `${both}&page=1&pageSize=10`])
  })

  test('name and department finished at the same time are both kept', async () => {
    const { address, fetchMock } = await openSecondPage()
    fireEvent.change(nameFilter(), { target: { value: 'mona' } })
    fireEvent.change(departmentFilter(), { target: { value: 'R&D' } })

    await act(async () => {
      finishTyping()
    })
    vi.useRealTimers()
    await screen.findByText('Mona Hassan')

    expect(address()).toBe('/employees?search=mona&department=R%26D')
    expect(requests(fetchMock).at(-1)).toBe('search=mona&department=R%26D&page=1&pageSize=10')
  })

  test('clear also removes a typed filter that was just applied', async () => {
    const { address, fetchMock } = await openSecondPage('/employees?page=2')
    fireEvent.change(departmentFilter(), { target: { value: 'R&D' } })

    await act(async () => {
      finishTyping()
      await vi.waitUntil(() => address() === '/employees?department=R%26D')
      expect(fetchMock).toHaveBeenCalledTimes(1)
      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    })
    vi.useRealTimers()
    await screen.findByText('Mona Hassan')

    expect(address()).toBe('/employees')
    expect(nameFilter()).toHaveValue('')
    expect(departmentFilter()).toHaveValue('')
    expect(statusFilter()).toHaveValue('')
    expect(requests(fetchMock)).toEqual(['page=2&pageSize=10', 'page=1&pageSize=10'])
  })

  test('the correction of a page past the end does not undo a new filter', async () => {
    const pastEnd = pageOf([], { page: 9, totalCount: 11, totalPages: 2 })
    const answer = deferred<Response>()
    const fetchMock = fakeFetch()
    fetchMock.mockReturnValueOnce(answer.promise).mockImplementation(async () => pageOf([mona]))
    const { address } = renderApp('/employees?search=a&page=9')

    await act(async () => {
      changeStatus('Inactive')
      await vi.waitUntil(() => address() === '/employees?search=a&status=Inactive')
      // React renders this answer before the new filter, so the page still sees page 9 of 2.
      answer.resolve(pastEnd)
      await vi.waitUntil(() => pastEnd.bodyUsed)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    await screen.findByText('Mona Hassan')

    expect(address()).toBe('/employees?search=a&status=Inactive')
    expect(nameFilter()).toHaveValue('a')
    expect(statusFilter()).toHaveValue('Inactive')
    expect(requests(fetchMock)).toEqual(['search=a&page=9&pageSize=10', 'search=a&status=Inactive&page=1&pageSize=10'])
  })
})

test('a filter changed after Back is added to the restored filters', async () => {
  const fetchMock = fakeFetch()
  fetchMock.mockImplementation(async () => pageOf([mona]))
  const { address, goBack } = renderApp('/employees?department=R%26D')
  await screen.findByText('Mona Hassan')
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(departmentFilter()).toHaveValue('')

  await goBack()
  await userEvent.selectOptions(statusFilter(), 'Active')

  expect(address()).toBe('/employees?department=R%26D&status=Active')
  expect(requests(fetchMock).at(-1)).toBe('department=R%26D&status=Active&page=1&pageSize=10')
})

describe('pagination', () => {
  test('changes the page and keeps the filters', async () => {
    const fetchMock = fakeFetch(
      pageOf([ali], { totalCount: 11, totalPages: 2 }),
      pageOf([mona], { page: 2, totalCount: 11, totalPages: 2 }),
    )
    const { address } = renderApp('/employees?status=Active')

    await userEvent.click(await screen.findByRole('button', { name: 'Next' }))
    await screen.findByText('Mona Hassan')

    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
    expect(address()).toBe('/employees?status=Active&page=2')
    expect(requests(fetchMock)).toEqual(['status=Active&page=1&pageSize=10', 'status=Active&page=2&pageSize=10'])
  })

  test.each([
    ['the last page', { totalCount: 11, totalPages: 2 }, '/employees?search=a&page=2', 'search=a&page=2&pageSize=10'],
    ['page 1 if nothing matches', { totalCount: 0, totalPages: 0 }, '/employees?search=a', 'search=a&page=1&pageSize=10'],
  ])('a page past the end is replaced by %s', async (_, totals, expectedAddress, expectedRequest) => {
    const items = totals.totalCount > 0 ? [mona] : []
    const fetchMock = fakeFetch(pageOf([], { page: 9, ...totals }), pageOf(items, { page: totals.totalPages, ...totals }))
    const { address } = renderApp('/employees?search=a&page=9')

    await screen.findByText(items.length > 0 ? 'Mona Hassan' : 'No matching employees')

    expect(address()).toBe(expectedAddress)
    expect(requests(fetchMock)).toEqual(['search=a&page=9&pageSize=10', expectedRequest])
  })
})

describe('errors', () => {
  test('a server error can be retried and shows no technical text', async () => {
    const fetchMock = fakeFetch(problemResponse(500, { title: 'Internal text' }), pageOf([mona]))
    renderApp('/employees')

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.queryByText(/Internal text/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(screen.getByRole('region', { name: 'Results' })).toHaveFocus()
    expect(await screen.findByText('Mona Hassan')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('a lost connection replaces results that no longer match the filters, and is not retried', async () => {
    const fetchMock = fakeFetch(pageOf([ali]))
    renderApp('/employees')
    await screen.findByText('Ali Samir')

    await userEvent.selectOptions(statusFilter(), 'Active')

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
    expect(screen.queryByText('Ali Samir')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('an outdated request is cancelled without an error, and its late answer is ignored', async () => {
    const outdated = deferred<Response>()
    const fetchMock = fakeFetch()
    fetchMock.mockReturnValueOnce(outdated.promise).mockResolvedValueOnce(pageOf([mona]))
    renderApp('/employees')

    await userEvent.selectOptions(statusFilter(), 'Active')
    await screen.findByText('Mona Hassan')
    await act(async () => outdated.resolve(pageOf([ali])))

    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
    expect(screen.getByText('Mona Hassan')).toBeInTheDocument()
    expect(screen.queryByText('Ali Samir')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
