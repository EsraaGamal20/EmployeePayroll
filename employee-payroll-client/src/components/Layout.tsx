import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { logOut } from '../auth/session.ts'

/** The header, navigation and content area around every page. */
export function Layout() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const previousPathname = useRef(pathname)

  // A browser moves focus when it loads a new page, but not when React swaps one. Without this,
  // keyboard and screen reader users would stay on a link that may no longer exist.
  useEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname
      mainRef.current?.focus()
      window.scrollTo(0, 0)
    }
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <div className="app-header-content">
          <Link className="app-name" to="/employees">
            Employee Payroll
          </Link>
          <nav aria-label="Main">
            <NavLink className="nav-link" to="/employees">
              Employees
            </NavLink>
          </nav>
          {/* The login page opens by itself, see RequireAuth. */}
          <button type="button" className="logout-button" onClick={logOut}>
            Log out
          </button>
        </div>
      </header>
      <main id="main" className="page" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}
