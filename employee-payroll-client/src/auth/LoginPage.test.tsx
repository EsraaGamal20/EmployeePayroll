import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { deferred } from '../test/deferred.ts'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch, jsonResponse, problemResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'
import { TEST_SESSION } from '../test/session.ts'
import { getAccessToken, getSessionStatus } from './session.ts'

const email = () => screen.getByRole('textbox', { name: 'Email' })
const password = () => screen.getByLabelText(/^Password/)
const submitButton = () => screen.getByRole('button', { name: 'Log in' })
const heading = () => screen.getByRole('heading', { level: 1 })

async function logIn() {
  await userEvent.type(email(), 'admin@example.com')
  await userEvent.type(password(), 'my password{Enter}')
}

// As in a newly opened tab.
beforeEach(() => sessionStorage.clear())

describe('login', () => {
  test('opens the employee list and keeps the token', async () => {
    const fetchMock = fakeFetch(jsonResponse(TEST_SESSION), pageOf([mona]))
    const { address } = renderApp('/login')
    expect(document.title).toBe('Log in – Employee Payroll')
    expect(email()).toHaveFocus()

    await logIn()

    expect(await screen.findByRole('row', { name: /Mona Hassan/ })).toBeInTheDocument()
    expect(address()).toBe('/employees')
    expect(getAccessToken()).toBe('test-token')
    expect(fetchMock.mock.calls[0][1]?.body).toBe('{"email":"admin@example.com","password":"my password"}')
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer test-token')
  })

  test('returns to the requested page with its filters', async () => {
    fakeFetch(jsonResponse(TEST_SESSION), pageOf([mona]))
    const { address } = renderApp('/employees?search=mona&status=Active')
    expect(address()).toBe('/login?returnTo=%2Femployees%3Fsearch%3Dmona%26status%3DActive')

    await logIn()

    await screen.findByRole('row', { name: /Mona Hassan/ })
    expect(address()).toBe('/employees?search=mona&status=Active')
  })

  test('never leaves the app because of a prepared link', async () => {
    fakeFetch(jsonResponse(TEST_SESSION), pageOf([mona]))
    const { address } = renderApp('/login?returnTo=https%3A%2F%2Fexample.com')

    await logIn()

    await screen.findByRole('row', { name: /Mona Hassan/ })
    expect(address()).toBe('/employees')
  })

  test('shows progress and sends only one request', async () => {
    const answer = deferred<Response>()
    const fetchMock = fakeFetch()
    fetchMock.mockReturnValueOnce(answer.promise).mockResolvedValueOnce(pageOf([mona]))
    renderApp('/login')

    await logIn()
    await userEvent.click(submitButton())
    await userEvent.type(email(), 'x{Enter}')

    expect(screen.getByText('Logging in…')).toBeInTheDocument()
    expect(submitButton()).toHaveAttribute('aria-disabled', 'true')
    expect(email()).toHaveValue('admin@example.com')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    answer.resolve(jsonResponse(TEST_SESSION))
    expect(await screen.findByRole('row', { name: /Mona Hassan/ })).toBeInTheDocument()
  })

  test('is skipped by someone who is already logged in', () => {
    renderAppLoggedIn('/login?returnTo=%2Femployees%2Fnew', '/employees/new')
  })

  function renderAppLoggedIn(start: string, expected: string) {
    sessionStorage.setItem('employee-payroll.session', JSON.stringify(TEST_SESSION))
    const { address } = renderApp(start)
    expect(address()).toBe(expected)
    expect(heading()).toHaveTextContent('Add employee')
  }
})

describe('form', () => {
  test('missing values are explained at the fields and not sent', async () => {
    const fetchMock = fakeFetch()
    renderApp('/login')

    await userEvent.click(submitButton())

    expect(email()).toHaveAccessibleDescription('Enter your email.')
    expect(password()).toHaveAccessibleDescription('Enter your password.')
    expect(email()).toHaveFocus()
    expect(fetchMock).not.toHaveBeenCalled()

    await userEvent.type(email(), 'a')
    expect(email()).not.toHaveAccessibleDescription()
  })

  test('the password can be shown and hidden, and is hidden again when sent', async () => {
    fakeFetch(problemResponse(401, {}))
    renderApp('/login')
    expect(password()).toHaveAttribute('type', 'password')

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password()).toHaveAttribute('type', 'text')

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(password()).toHaveAttribute('type', 'password')

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    await logIn()
    expect(password()).toHaveAttribute('type', 'password')
  })

  test('the keyboard reaches the fields and buttons in order', async () => {
    renderApp('/login')

    for (const element of [password(), screen.getByRole('button', { name: 'Show password' }), submitButton()]) {
      await userEvent.tab()
      expect(element).toHaveFocus()
    }
  })

  test('password managers can fill in the fields', () => {
    renderApp('/login')

    expect(email()).toHaveAttribute('autocomplete', 'username')
    expect(password()).toHaveAttribute('autocomplete', 'current-password')
  })
})

describe('failed login', () => {
  test('a wrong email or password gets one message, and the input stays', async () => {
    fakeFetch(problemResponse(401, { detail: 'The email or password is incorrect.' }))
    renderApp('/login')

    await logIn()

    expect(await screen.findByRole('alert')).toHaveTextContent(/^The email or password is incorrect\.$/)
    expect(email()).toHaveValue('admin@example.com')
    expect(email()).not.toHaveAttribute('aria-invalid')
    expect(password()).not.toHaveAttribute('aria-invalid')
    expect(submitButton()).toHaveAttribute('aria-disabled', 'false')
    expect(getSessionStatus()).toBe('none')
  })

  test.each([
    ['42', 'Wait 42 seconds, then try again.'],
    ['1', 'Wait 1 second, then try again.'],
    [undefined, 'Wait a minute, then try again.'],
  ])('too many attempts with Retry-After %s says how long to wait', async (header, message) => {
    const response = problemResponse(429, { detail: 'Too many login attempts. Wait a minute and try again.' })
    if (header) response.headers.set('Retry-After', header)
    fakeFetch(response)
    renderApp('/login')

    await logIn()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Too many login attempts')
    expect(within(alert).getByText(message)).toBeInTheDocument()
  })

  test("the API's validation messages are shown at the fields", async () => {
    fakeFetch(problemResponse(400, { errors: { password: ["'Password' must be 128 characters or fewer."] } }))
    renderApp('/login')

    await logIn()

    await waitFor(() =>
      expect(password()).toHaveAccessibleDescription("'Password' must be 128 characters or fewer."),
    )
    expect(password()).toHaveFocus()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('a lost connection is explained, and a second attempt works', async () => {
    const fetchMock = fakeFetch()
    renderApp('/login')
    await logIn()
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')

    fetchMock.mockResolvedValueOnce(jsonResponse(TEST_SESSION)).mockResolvedValueOnce(pageOf([mona]))
    await userEvent.click(submitButton())

    expect(await screen.findByRole('row', { name: /Mona Hassan/ })).toBeInTheDocument()
  })

  test('a token that is already expired points to the clock and is not kept', async () => {
    fakeFetch(jsonResponse({ ...TEST_SESSION, expiresAt: '2020-01-01T00:00:00Z' }))
    renderApp('/login')

    await logIn()

    expect(await screen.findByRole('alert')).toHaveTextContent("Check your computer's clock")
    expect(sessionStorage).toHaveLength(0)
  })

  test('nothing typed into the form is logged', async () => {
    const consoleMethods = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) => vi.spyOn(console, name))
    fakeFetch(problemResponse(500, {}))
    renderApp('/login')

    await logIn()
    await act(async () => {})

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    consoleMethods.forEach((method) => expect(method).not.toHaveBeenCalled())
  })
})
