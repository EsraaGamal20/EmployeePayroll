import { useSyncExternalStore } from 'react'
import type { LoginResponse } from '../api/types.ts'

/**
 * - `active`: logged in, as far as the browser can tell. Only the API decides whether the token is really valid.
 * - `ended`: the token expired or the API refused it.
 * - `loggedOut`: the user logged out, here or in another tab.
 * - `none`: not logged in since the page was loaded.
 */
export type SessionStatus = 'active' | 'ended' | 'loggedOut' | 'none'

// sessionStorage survives a reload, but belongs to one tab and is gone when the tab closes.
const STORAGE_KEY = 'employee-payroll.session'

let inactiveStatus: Exclude<SessionStatus, 'active'> = 'none'
const listeners = new Set<() => void>()

// Tells other tabs about a logout. It never carries the token.
const LOGOUT_MESSAGE = 'logout'
const channel = new BroadcastChannel(STORAGE_KEY)
channel.onmessage = ({ data }) => {
  if (data === LOGOUT_MESSAGE && getSessionStatus() === 'active') {
    removeSession('loggedOut')
  }
}

export function saveSession({ accessToken, expiresAt }: LoginResponse): void {
  // Field by field, so nothing else from the response is ever stored.
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken, expiresAt }))
  inactiveStatus = 'none'
  notify()
}

/** Undefined if nobody is logged in or the token has expired. */
export function getAccessToken(): string | undefined {
  const session = readSession()
  return session && !isExpired(session) ? session.accessToken : undefined
}

export function getSessionStatus(): SessionStatus {
  const session = readSession()
  if (!session) {
    return inactiveStatus
  }
  return isExpired(session) ? 'ended' : 'active'
}

/** For a token that expired or was refused. */
export function endSession(): void {
  removeSession('ended')
}

export function logOut(): void {
  removeSession('loggedOut')
  channel.postMessage(LOGOUT_MESSAGE)
}

/** Renders the component again when the user logs in or out, or the session ends. */
export function useSessionStatus(): SessionStatus {
  return useSyncExternalStore(subscribe, getSessionStatus)
}

function removeSession(status: 'ended' | 'loggedOut') {
  sessionStorage.removeItem(STORAGE_KEY)
  inactiveStatus = status
  notify()
}

/** Ignores a value that this module did not write, because anyone can edit the storage in the browser's tools. */
function readSession(): LoginResponse | undefined {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')
    return isSession(value) ? value : undefined
  } catch {
    return undefined
  }
}

function isSession(value: unknown): value is LoginResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'accessToken' in value &&
    typeof value.accessToken === 'string' &&
    'expiresAt' in value &&
    typeof value.expiresAt === 'string'
  )
}

/** An unreadable time counts as expired. */
function isExpired({ expiresAt }: LoginResponse): boolean {
  return !(Date.now() < Date.parse(expiresAt))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notify() {
  listeners.forEach((listener) => listener())
}
