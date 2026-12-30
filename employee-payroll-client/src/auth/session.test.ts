import { afterEach, expect, test, vi } from 'vitest'
import { TEST_SESSION } from '../test/session.ts'
import { endSession, getAccessToken, getSessionStatus, logOut, saveSession } from './session.ts'

const STORAGE_KEY = 'employee-payroll.session'

/** Another tab of the app, which sees the messages but not this tab's storage. */
function openOtherTab() {
  const channel = new BroadcastChannel(STORAGE_KEY)
  const messages: unknown[] = []
  channel.onmessage = ({ data }) => messages.push(data)
  otherTabs.push(channel)
  return { channel, messages }
}

const otherTabs: BroadcastChannel[] = []
afterEach(() => {
  otherTabs.splice(0).forEach((channel) => channel.close())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('only sessionStorage holds the token, without other fields of the response', () => {
  saveSession({ ...TEST_SESSION, extra: 'x' } as typeof TEST_SESSION)

  expect(JSON.parse(sessionStorage.getItem(STORAGE_KEY)!)).toEqual(TEST_SESSION)
  expect(sessionStorage).toHaveLength(1)
  expect(localStorage).toHaveLength(0)
  expect(document.cookie).toBe('')
})

/** Runs the module again, as loading the page does. This copy must not react to the messages of later tests. */
async function loadPage() {
  vi.stubGlobal('BroadcastChannel', class {})
  vi.resetModules()
  return import('./session.ts')
}

test('the session is restored when the page is loaded again', async () => {
  const reloaded = await loadPage()

  expect(reloaded.getSessionStatus()).toBe('active')
  expect(reloaded.getAccessToken()).toBe('test-token')
})

test('a new tab starts without a session', async () => {
  sessionStorage.clear()
  const newTab = await loadPage()

  expect(newTab.getSessionStatus()).toBe('none')
  expect(newTab.getAccessToken()).toBeUndefined()
})

test.each([
  ['logOut', logOut, 'loggedOut'],
  ['endSession', endSession, 'ended'],
])('%s removes the token', (_, action, status) => {
  action()

  expect(getSessionStatus()).toBe(status)
  expect(getAccessToken()).toBeUndefined()
  expect(sessionStorage).toHaveLength(0)
})

test('the token is not used from the moment it expires', () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-15T10:59:59.999Z') })
  saveSession({ accessToken: 'a', expiresAt: '2026-03-15T11:00:00+00:00' })
  expect(getAccessToken()).toBe('a')

  vi.setSystemTime(new Date('2026-03-15T11:00:00Z'))

  expect(getAccessToken()).toBeUndefined()
  expect(getSessionStatus()).toBe('ended')
})

test.each([
  ['text', 'not JSON'],
  ['a list', '[]'],
  ['null', 'null'],
  ['no expiry', '{"accessToken":"a"}'],
  ['a wrong type', '{"accessToken":5,"expiresAt":"2999-01-01T00:00:00Z"}'],
  ['an unreadable expiry', '{"accessToken":"a","expiresAt":"soon"}'],
])('stored data with %s gives no token', (_, stored) => {
  sessionStorage.setItem(STORAGE_KEY, stored)

  expect(getAccessToken()).toBeUndefined()
  expect(getSessionStatus()).not.toBe('active')
})

test('logging out tells other tabs, without sending the token', async () => {
  const { messages } = openOtherTab()

  logOut()

  await vi.waitFor(() => expect(messages).toEqual(['logout']))
})

test('a logout in another tab ends this session', async () => {
  openOtherTab().channel.postMessage('logout')

  await vi.waitFor(() => expect(getSessionStatus()).toBe('loggedOut'))
  expect(sessionStorage).toHaveLength(0)
})

test('an expired session in this tab does not end the others', async () => {
  const { channel, messages } = openOtherTab()

  endSession()
  // Messages arrive in order, so once this answer is here, an earlier message would be too.
  saveSession(TEST_SESSION)
  logOut()
  await vi.waitFor(() => expect(messages.length).toBeGreaterThan(0))

  expect(messages).toEqual(['logout'])
  channel.close()
})
