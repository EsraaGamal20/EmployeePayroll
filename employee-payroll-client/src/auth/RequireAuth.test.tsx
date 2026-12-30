import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch, jsonResponse, problemResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'
import { TEST_SESSION } from '../test/session.ts'
import { saveSession } from './session.ts'

const heading = () => screen.getByRole('heading', { level: 1 })

afterEach(() => vi.useRealTimers())

describe('without a session', () => {
  test.each([
    '/employees',
    '/employees/new',
    '/employees/0190-1/edit',
    '/employees/0190-1/payslip?month=2026-03',
    '/unknown',
  ])('%s opens the login page at once and requests nothing', (page) => {
    sessionStorage.clear()
    const fetchMock = fakeFetch()

    const { address } = renderApp(page)

    // Checked right after the first render, so the page itself was never shown.
    expect(heading()).toHaveTextContent('Log in')
    expect(address()).toBe(`/login?returnTo=${encodeURIComponent(page)}`)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('status', { name: /session/ })).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('logout', () => {
  test('opens the login page without a return address, and Back does not show the data again', async () => {
    fakeFetch(pageOf([mona]), jsonResponse(mona))
    const { address, goBack } = renderApp('/employees')
    await userEvent.click(await screen.findByRole('link', { name: 'Edit Mona Hassan' }))
    await screen.findByRole('textbox', { name: /Full name/ })

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(address()).toBe('/login')
    expect(screen.getByText('You are logged out.')).toBeInTheDocument()
    expect(sessionStorage).toHaveLength(0)

    await goBack()
    expect(heading()).toHaveTextContent('Log in')
    expect(screen.queryByText('Mona Hassan')).not.toBeInTheDocument()
  })

  test('in another tab opens the login page here too', async () => {
    fakeFetch(pageOf([mona]))
    renderApp('/employees')
    await screen.findByRole('row', { name: /Mona Hassan/ })
    const otherTab = new BroadcastChannel('employee-payroll.session')

    otherTab.postMessage('logout')

    expect(await screen.findByText('You are logged out.')).toBeInTheDocument()
    otherTab.close()
  })
})

describe('refused token', () => {
  test('opens the login page once and returns to the same page after login', async () => {
    const fetchMock = fakeFetch(problemResponse(401, { title: 'Unauthorized' }))
    const { address } = renderApp('/employees?page=2')

    expect(await screen.findByText('Your session has ended. Log in again to continue.')).toBeInTheDocument()
    expect(address()).toBe('/login?returnTo=%2Femployees%3Fpage%3D2')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock
      .mockResolvedValueOnce(jsonResponse(TEST_SESSION))
      .mockResolvedValueOnce(pageOf([mona], { page: 2, totalPages: 2, totalCount: 11 }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Email' }), 'admin@example.com')
    await userEvent.type(screen.getByLabelText(/^Password/), 'my password{Enter}')

    await screen.findByRole('row', { name: /Mona Hassan/ })
    expect(address()).toBe('/employees?page=2')
  })

  test('also ends the session while deleting', async () => {
    fakeFetch(pageOf([mona]), problemResponse(401, {}))
    renderApp('/employees')

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Mona Hassan' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Your session has ended. Log in again to continue.')).toBeInTheDocument()
  })
})

describe('expired token', () => {
  test('opens the login page while a page is open, and is removed', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date('2026-03-15T10:00:00Z') })
    saveSession({ accessToken: 'a', expiresAt: '2026-03-15T11:00:00+00:00' })
    fakeFetch(pageOf([mona]))
    renderApp('/employees')
    await screen.findByRole('row', { name: /Mona Hassan/ })

    act(() => vi.advanceTimersByTime(59 * 60_000))
    expect(heading()).toHaveTextContent('Employees')

    act(() => vi.advanceTimersByTime(60_000))
    expect(heading()).toHaveTextContent('Log in')
    expect(screen.getByText('Your session has ended. Log in again to continue.')).toBeInTheDocument()
    expect(sessionStorage).toHaveLength(0)
  })

  test('found when the page loads shows no data and sends nothing', () => {
    saveSession({ accessToken: 'a', expiresAt: '2020-01-01T00:00:00Z' })
    const fetchMock = fakeFetch()

    renderApp('/employees')

    expect(heading()).toHaveTextContent('Log in')
    expect(screen.getByText('Your session has ended. Log in again to continue.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
