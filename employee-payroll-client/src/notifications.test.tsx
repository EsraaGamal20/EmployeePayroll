import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { endSession, logOut } from './auth/session.ts'
import { mona, pageOf } from './test/employees.ts'
import { fakeFetch, jsonResponse, problemResponse } from './test/fakeFetch.ts'
import { renderApp } from './test/renderApp.tsx'

const ali = { ...mona, id: '0190-2', fullName: 'Ali Samir' }
const deleted = () => new Response(null, { status: 204 })

beforeEach(() => {
  // The clock also runs by itself, because requests and user events need it. The checks leave a second for that.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
})

afterEach(() => {
  vi.useRealTimers()
})

const user = userEvent.setup({ delay: null })
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const click = (name: string) => user.click(screen.getByRole('button', { name }))
const dismiss = () => click('Dismiss message')

async function expectToDisappearAfter10Seconds(text: string) {
  // The timer starts in an effect, which can run just after the text appears.
  await act(async () => {})
  expect(screen.getByText(text)).toBeInTheDocument()
  wait(9_000)
  expect(screen.getByText(text)).toBeInTheDocument()
  wait(1_000)
  expect(screen.queryByText(text)).not.toBeInTheDocument()
}

async function deleteEmployee(name: string) {
  await user.click(await screen.findByRole('button', { name: `Delete ${name}` }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
}

/** Opens the form and waits for its two requests, the employee and the departments, so the answers keep their order. */
async function openEditForm(...responses: Response[]) {
  const fetchMock = fakeFetch(jsonResponse(mona), pageOf([mona]), ...responses)
  renderApp('/employees/0190-1/edit')
  await screen.findByRole('button', { name: 'Save changes' })
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
}

describe('each notification disappears after 10 seconds', () => {
  test('employee saved', async () => {
    await openEditForm(jsonResponse(mona), pageOf([mona]))
    await click('Save changes')

    expect(await screen.findByText('Mona Hassan was updated.')).toHaveRole('status')

    await expectToDisappearAfter10Seconds('Mona Hassan was updated.')
  })

  test('employee deleted', async () => {
    fakeFetch(pageOf([ali, mona]), deleted(), pageOf([ali]))
    renderApp('/employees')
    await deleteEmployee('Mona Hassan')
    await screen.findByText('Mona Hassan was deleted.')

    await expectToDisappearAfter10Seconds('Mona Hassan was deleted.')
  })

  test.each([
    ['a server error', problemResponse(500, {}), 'Something went wrong'],
    ['another error', problemResponse(400, { errors: { '': ['Bad request.'] } }), 'The employee was not saved'],
    ['a deleted employee', problemResponse(404, {}), 'Employee not found'],
  ])('saving failed because of %s, and the form stays', async (_, response, title) => {
    await openEditForm(response)
    await click('Save changes')
    expect(await screen.findByRole('alert')).toHaveTextContent(title)

    await expectToDisappearAfter10Seconds(title)

    expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Mona Hassan')
  })

  test('deleting failed, and the dialog stays', async () => {
    fakeFetch(pageOf([mona]), problemResponse(409, { detail: 'The reason.' }))
    renderApp('/employees')
    await deleteEmployee('Mona Hassan')
    await screen.findByRole('alert')

    await expectToDisappearAfter10Seconds('The reason.')

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  test('login failed', async () => {
    endSession()
    fakeFetch(problemResponse(401, {}))
    renderApp('/login')
    await user.type(screen.getByLabelText(/^Email/), 'admin@example.test')
    await user.type(screen.getByLabelText(/^Password/), 'wrong')
    await click('Log in')
    await screen.findByRole('alert')

    await expectToDisappearAfter10Seconds('The email or password is incorrect.')
  })

  test.each([
    ['logged out', logOut, 'You are logged out.'],
    ['session ended', endSession, 'Your session has ended. Log in again to continue.'],
  ])('%s', async (_, leave, text) => {
    fakeFetch(pageOf([mona]))
    renderApp('/employees')
    act(leave)
    await screen.findByText(text)

    await expectToDisappearAfter10Seconds(text)
  })
})

test('messages in place of data stay, because the page would be empty without them', async () => {
  fakeFetch(problemResponse(500, {}))
  renderApp('/employees')
  await screen.findByRole('button', { name: 'Try again' })

  wait(60_000)

  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  expect(screen.queryByRole('button', { name: 'Dismiss message' })).not.toBeInTheDocument()
})

test('a newer notification keeps its own 10 seconds', async () => {
  fakeFetch(pageOf([ali, mona]), deleted(), pageOf([ali]), deleted(), pageOf([]))
  renderApp('/employees')
  await deleteEmployee('Mona Hassan')
  await screen.findByText('Mona Hassan was deleted.')
  wait(7_000)
  await deleteEmployee('Ali Samir')
  await screen.findByText('Ali Samir was deleted.')
  expect(screen.queryByText('Mona Hassan was deleted.')).not.toBeInTheDocument()

  await expectToDisappearAfter10Seconds('Ali Samir was deleted.')
})

test('a notification and an error at the same time disappear one after the other', async () => {
  fakeFetch(pageOf([ali, mona]), deleted(), pageOf([ali]), problemResponse(409, { detail: 'The reason.' }))
  renderApp('/employees')
  await deleteEmployee('Mona Hassan')
  await screen.findByText('Mona Hassan was deleted.')
  wait(5_000)
  await deleteEmployee('Ali Samir')
  await screen.findByText('The reason.')

  wait(5_000)
  expect(screen.queryByText('Mona Hassan was deleted.')).not.toBeInTheDocument()
  expect(screen.getByText('The reason.')).toBeInTheDocument()
  wait(5_000)
  expect(screen.queryByText('The reason.')).not.toBeInTheDocument()
})

describe('dismissing', () => {
  test('removes the notification and returns the focus', async () => {
    await openEditForm(problemResponse(500, {}))
    await click('Save changes')
    await screen.findByRole('alert')

    await dismiss()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save changes' })).toHaveFocus()
  })

  test('does not affect the next notification', async () => {
    await openEditForm(problemResponse(500, {}), problemResponse(500, {}))
    await click('Save changes')
    await screen.findByRole('alert')
    wait(8_000)
    await dismiss()

    await click('Save changes')
    await screen.findByRole('alert')

    await expectToDisappearAfter10Seconds('Something went wrong')
  })

  test('the focus is also kept if the time runs out on the button', async () => {
    fakeFetch(pageOf([mona]), problemResponse(500, {}))
    renderApp('/employees')
    await deleteEmployee('Mona Hassan')
    const button = await screen.findByRole('button', { name: 'Dismiss message' })
    act(() => button.focus())

    wait(10_000)

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' })).toHaveFocus()
  })
})

describe('position', () => {
  test('toasts are outside the page content, on pages with and without the header', async () => {
    fakeFetch(pageOf([mona]), deleted(), pageOf([]))
    renderApp('/employees')
    await deleteEmployee('Mona Hassan')
    const saved = await screen.findByText('Mona Hassan was deleted.')
    await waitFor(() => expect(saved.closest('.toast-region')?.parentElement).toBe(document.body))
    expect(screen.getByRole('main')).not.toContainElement(saved)

    act(logOut)
    const loggedOut = await screen.findByText('You are logged out.')
    expect(loggedOut.closest('.toast-region')?.parentElement).toBe(document.body)
    expect(screen.getByRole('main')).not.toContainElement(loggedOut)
  })

  test('an open dialog blocks the page, so all toasts move into it and back', async () => {
    fakeFetch(pageOf([ali, mona]), deleted(), pageOf([ali]), problemResponse(500, {}))
    renderApp('/employees')
    await deleteEmployee('Mona Hassan')
    const success = await screen.findByText('Mona Hassan was deleted.')

    await deleteEmployee('Ali Samir')
    const dialog = screen.getByRole('dialog')
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Something went wrong')
    expect(dialog).toContainElement(success)

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(success.closest('.toast-region')?.parentElement).toBe(document.body)
    expect(success).toBeInTheDocument()
  })

  test('errors in place of data stay in the page', async () => {
    fakeFetch(problemResponse(500, {}))
    renderApp('/employees')

    expect(screen.getByRole('main')).toContainElement(await screen.findByRole('alert'))
  })
})
