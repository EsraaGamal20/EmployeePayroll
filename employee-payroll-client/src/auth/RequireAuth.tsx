import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { LOGIN_PATH, loginAddress } from './returnTo.ts'
import { endSession, getSessionStatus, useSessionStatus } from './session.ts'

const EXPIRY_CHECK_INTERVAL_MS = 1000

/** Shows the pages inside it only while the user is logged in. Otherwise it opens the login page. */
export function RequireAuth() {
  const status = useSessionStatus()
  const { pathname, search, hash } = useLocation()

  // Checked regularly, because one long timer would be late after the computer was asleep.
  useEffect(() => {
    if (status !== 'active') {
      return
    }

    const interval = setInterval(() => {
      if (getSessionStatus() === 'ended') {
        endSession()
      }
    }, EXPIRY_CHECK_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [status])

  if (status === 'active') {
    return <Outlet />
  }

  // Someone who logged out on purpose starts at the employee list next time.
  const loginPage = status === 'loggedOut' ? LOGIN_PATH : loginAddress(pathname + search + hash)
  return <Navigate to={loginPage} replace />
}
