import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Payslip } from '../api/types.ts'
import { deferred } from '../test/deferred.ts'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch, jsonResponse, problemResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'

const PAGE = '/employees/0190-1/payslip'

const march: Payslip = {
  employeeId: '0190-1',
  employeeName: 'Mona Hassan',
  month: '2026-03',
  baseSalary: 18000.55,
  allowances: [
    { name: 'Transport', amount: 400 },
    { name: 'Housing', amount: 600 },
  ],
  totalAllowances: 1000,
  grossSalary: 19000.55,
  incomeTax: 1400.06,
  socialInsurance: 500,
  otherDeductions: [{ name: 'Health plan', amount: 50 }],
  totalOtherDeductions: 50,
  netSalary: 17050.49,
}
const payslipOf = (month: string, changes: Partial<Payslip> = {}) => jsonResponse({ ...march, month, ...changes })

beforeEach(() => {
  // Only the date is fake, so the pause after typing is real.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 3, 15) })
})

afterEach(() => {
  vi.useRealTimers()
})

const monthField = () => screen.getByLabelText<HTMLInputElement>('Month')
const changeMonth = (value: string) => fireEvent.input(monthField(), { target: { value } })
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 400)))

function requests(fetchMock: ReturnType<typeof fakeFetch>): string[] {
  return fetchMock.mock.calls.map(([url]) => String(url).replace('http://api.test/api/employees/', ''))
}

function rowsOf(name: string): (string | null)[][] {
  const rows = within(screen.getByRole('table', { name })).getAllByRole('row')
  return rows.map((row) => [...row.children].map((cell) => cell.textContent))
}

describe('payslip', () => {
  test('shows loading, then every amount from the API', async () => {
    const fetchMock = fakeFetch(payslipOf('2026-03'))
    renderApp(`${PAGE}?month=2026-03`)
    expect(screen.getByText('Loading payslip…')).toBeInTheDocument()

    expect(await screen.findByRole('article', { name: 'Mona Hassan' })).toHaveTextContent('Net salary 17,050.49')

    expect(screen.getByRole('status')).toHaveTextContent('Payslip for March 2026')
    expect(rowsOf('Earnings')).toEqual([
      ['Base salary', '18,000.55'],
      ['Transport', '400.00'],
      ['Housing', '600.00'],
      ['Total allowances', '1,000.00'],
      ['Gross salary', '19,000.55'],
    ])
    expect(rowsOf('Deductions')).toEqual([
      ['Income tax', '1,400.06'],
      ['Social insurance', '500.00'],
      ['Health plan', '50.00'],
      ['Total other deductions', '50.00'],
    ])
    expect(monthField()).toHaveValue('2026-03')
    expect(requests(fetchMock)).toEqual(['0190-1/payslip?month=2026-03'])
  })

  test('works without allowances and other deductions', async () => {
    fakeFetch(payslipOf('2026-03', { allowances: [], totalAllowances: 0, otherDeductions: [], totalOtherDeductions: 0 }))
    renderApp(`${PAGE}?month=2026-03`)
    await screen.findByRole('article')

    expect(rowsOf('Earnings').map(([name]) => name)).toEqual(['Base salary', 'Total allowances', 'Gross salary'])
    expect(rowsOf('Deductions').at(-1)).toEqual(['Total other deductions', '0.00'])
  })

  test('opens from the list and links back to it', async () => {
    const fetchMock = fakeFetch(pageOf([mona]), payslipOf('2026-04'), pageOf([mona]))
    const { address } = renderApp('/employees')

    await userEvent.click(await screen.findByRole('link', { name: 'Payslip for Mona Hassan' }))
    await screen.findByText('Payslip for April 2026')
    expect(address()).toBe(`${PAGE}?month=2026-04`)

    await userEvent.click(screen.getByRole('link', { name: 'Back to employees' }))
    await screen.findByRole('table', { name: 'Employees' })
    expect(address()).toBe('/employees')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

describe('month', () => {
  test.each(['', '?month=', '?month=2026-13', '?month=2026-3', '?month=2026-05-01', '?month=0000-01', '?month=abc'])(
    'the address "%s" becomes the current month with one request',
    async (query) => {
      const fetchMock = fakeFetch(payslipOf('2026-04'))
      const { address } = renderApp(PAGE + query)

      await screen.findByText('Payslip for April 2026')

      expect(address()).toBe(`${PAGE}?month=2026-04`)
      expect(monthField()).toHaveValue('2026-04')
      expect(requests(fetchMock)).toEqual(['0190-1/payslip?month=2026-04'])
    },
  )

  test('the corrected address replaces the old one, so Back leaves the page', async () => {
    fakeFetch(pageOf([mona]), payslipOf('2026-04'), pageOf([mona]))
    const { address, goBack } = renderApp('/employees')
    await userEvent.click(await screen.findByRole('link', { name: 'Payslip for Mona Hassan' }))
    await screen.findByText('Payslip for April 2026')

    await goBack()

    expect(address()).toBe('/employees')
  })

  describe('in the future', () => {
    const refused = () => problemResponse(400, { errors: { month: ["'Month' cannot be in the future."] } })

    test('stays in the address, and the API decides that there is no payslip', async () => {
      const fetchMock = fakeFetch(refused())
      const { address } = renderApp(`${PAGE}?month=2026-05`)

      expect(await screen.findByText("'Month' cannot be in the future.")).toBeInTheDocument()

      expect(address()).toBe(`${PAGE}?month=2026-05`)
      expect(monthField()).toHaveValue('2026-05')
      expect(monthField()).not.toHaveAttribute('aria-invalid')
      expect(requests(fetchMock)).toEqual(['0190-1/payslip?month=2026-05'])
    })

    test('shows the payslip if the API has one, for example because its clock is ahead', async () => {
      fakeFetch(payslipOf('2026-05'))
      const { address } = renderApp(`${PAGE}?month=2026-05`)

      expect(await screen.findByText('Payslip for May 2026')).toBeInTheDocument()
      expect(address()).toBe(`${PAGE}?month=2026-05`)
    })

    test.each(['2026-05', '2027-01'])('cannot be chosen: %s is explained and sends nothing', async (month) => {
      const fetchMock = fakeFetch(payslipOf('2026-04'))
      const { address } = renderApp(`${PAGE}?month=2026-04`)
      await screen.findByText('Payslip for April 2026')

      changeMonth(month)
      await waitFor(() => expect(monthField()).toHaveAccessibleDescription('Choose the current month or an earlier one.'))

      expect(monthField()).toBeInvalid()
      expect(address()).toBe(`${PAGE}?month=2026-04`)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })

  test.each(['2026-04', '2026-03', '2025-12'])('the current or a past month can be chosen: %s', async (month) => {
    fakeFetch(payslipOf('2026-02'), payslipOf(month))
    const { address } = renderApp(`${PAGE}?month=2026-02`)
    await screen.findByText('Payslip for February 2026')

    changeMonth(month)

    await waitFor(() => expect(address()).toBe(`${PAGE}?month=${month}`))
    expect(monthField()).toBeValid()
  })

  // Local times around midnight, which are in another month in UTC wherever the tests run, except in UTC.
  test.each([
    [new Date(2026, 3, 30, 23, 59, 59), '2026-04'],
    [new Date(2026, 4, 1, 0, 0, 1), '2026-05'],
  ])('the calendar ends with the current local month', async (now, currentMonth) => {
    vi.setSystemTime(now)
    fakeFetch(payslipOf('2026-03'))
    renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')

    expect(monthField()).toHaveAttribute('max', currentMonth)
  })

  test('changing it updates the address, and Back and Forward restore it with its payslip', async () => {
    const fetchMock = fakeFetch(payslipOf('2026-03'), payslipOf('2026-02'), payslipOf('2026-03'), payslipOf('2026-02'))
    const { address, goBack, goForward } = renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')

    changeMonth('2026-02')
    await screen.findByText('Payslip for February 2026')
    expect(address()).toBe(`${PAGE}?month=2026-02`)

    await goBack()
    await screen.findByText('Payslip for March 2026')
    expect(address()).toBe(`${PAGE}?month=2026-03`)
    expect(monthField()).toHaveValue('2026-03')

    await goForward()
    await screen.findByText('Payslip for February 2026')
    expect(monthField()).toHaveValue('2026-02')
    expect(requests(fetchMock)).toEqual(
      ['2026-03', '2026-02', '2026-03', '2026-02'].map((month) => `0190-1/payslip?month=${month}`),
    )
  })

  test('several quick changes send one request for the last one', async () => {
    const fetchMock = fakeFetch(payslipOf('2026-03'), payslipOf('2024-12'))
    const { address, goBack } = renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')

    // What Chrome reports while "12" and "2024" are typed.
    for (const value of ['2026-01', '2025-12', '0002-12', '0020-12', '0202-12', '2024-12']) {
      changeMonth(value)
    }
    await screen.findByText('Payslip for December 2024')

    expect(requests(fetchMock).slice(1)).toEqual(['0190-1/payslip?month=2024-12'])
    await goBack()
    expect(address()).toBe(`${PAGE}?month=2026-03`)
  })

  test('choosing the same month again sends nothing', async () => {
    const fetchMock = fakeFetch(payslipOf('2026-03'))
    renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')

    changeMonth('2026-02')
    changeMonth('2026-03')
    await pause()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test.each(['', '0202-03'])('the input "%s" is explained and sends nothing', async (value) => {
    const fetchMock = fakeFetch(payslipOf('2026-03'))
    const { address } = renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')

    changeMonth(value)
    await waitFor(() => expect(monthField()).toHaveAccessibleDescription(/^Enter a month as YYYY-MM/))

    expect(monthField()).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a month as YYYY-MM')
    expect(address()).toBe(`${PAGE}?month=2026-03`)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    changeMonth('2026-03')
    expect(monthField()).not.toHaveAttribute('aria-invalid')
  })

  test('Back removes an error about the input', async () => {
    fakeFetch(payslipOf('2026-03'), payslipOf('2026-02'), payslipOf('2026-03'))
    const { goBack } = renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')
    changeMonth('2026-02')
    await screen.findByText('Payslip for February 2026')
    changeMonth('')
    await waitFor(() => expect(monthField()).toHaveAttribute('aria-invalid', 'true'))

    await goBack()

    expect(monthField()).toHaveValue('2026-03')
    expect(monthField()).not.toHaveAttribute('aria-invalid')
  })

  test('the previous payslip is hidden while loading, and a late answer for it is ignored', async () => {
    const late = deferred<Response>()
    const next = deferred<Response>()
    const fetchMock = fakeFetch(payslipOf('2026-03'))
    fetchMock.mockReturnValueOnce(late.promise).mockReturnValueOnce(next.promise)
    renderApp(`${PAGE}?month=2026-03`)
    await screen.findByText('Payslip for March 2026')

    changeMonth('2026-02')
    await screen.findByText('Loading payslip…')
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    changeMonth('2026-01')
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(fetchMock.mock.calls[1][1]?.signal?.aborted).toBe(true)

    await act(async () => next.resolve(payslipOf('2026-01')))
    await screen.findByText('Payslip for January 2026')
    await act(async () => late.resolve(payslipOf('2026-02')))
    expect(screen.getByText('Payslip for January 2026')).toBeInTheDocument()
  })
})

describe('errors', () => {
  test('404 says that the employee was not found and links to the list', async () => {
    fakeFetch(problemResponse(404, { title: 'Not Found', detail: "Employee '0190-1' was not found." }))
    renderApp(`${PAGE}?month=2026-03`)

    expect(await screen.findByRole('alert')).toHaveTextContent('Employee not found')
    expect(screen.getByRole('link', { name: 'Back to employees' })).toHaveAttribute('href', '/employees')
    expect(screen.queryByLabelText('Month')).not.toBeInTheDocument()
  })

  test.each([
    ['409', problemResponse(409, { detail: 'A payslip cannot be issued for an inactive employee.' }), /inactive employee/],
    ['400', problemResponse(400, { errors: { month: ["'Month' cannot be in the future."] } }), /cannot be in the future/],
    ['409 without a reason', problemResponse(409, {}), /cannot be issued for this employee and month/],
  ])('%s explains why there is no payslip, and another month can be chosen', async (_, response, reason) => {
    fakeFetch(response, payslipOf('2026-03'))
    renderApp(`${PAGE}?month=2026-04`)

    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('No payslip for this month')
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()

    changeMonth('2026-03')
    expect(await screen.findByText('Payslip for March 2026')).toBeInTheDocument()
  })

  test.each([
    ['a server error', () => Promise.resolve(problemResponse(500, { title: 'Internal text' })), 'Reference for support: 00-abc-01'],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch')), 'Cannot reach the server'],
  ])('%s can be retried and shows no technical text', async (_, fail, message) => {
    const fetchMock = fakeFetch()
    fetchMock.mockImplementationOnce(fail).mockResolvedValueOnce(payslipOf('2026-03'))
    renderApp(`${PAGE}?month=2026-03`)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByText(/Internal text|Failed to fetch/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(screen.getByRole('region', { name: 'Payslip' })).toHaveFocus()
    expect(await screen.findByText('Payslip for March 2026')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
