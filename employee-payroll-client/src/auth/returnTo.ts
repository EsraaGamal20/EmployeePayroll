export const LOGIN_PATH = '/login'
const DEFAULT_DESTINATION = '/employees'
const PARAMETER = 'returnTo'

/** The login page's address, with the page to open after login. */
export function loginAddress(destination: string): string {
  return `${LOGIN_PATH}?${new URLSearchParams({ [PARAMETER]: destination })}`
}

/**
 * Reads the page to open after login. Anyone can put any address into a link to the login page,
 * so everything except a path inside this app is replaced by the employee list.
 */
export function readReturnTo(search: string): string {
  const value = new URLSearchParams(search).get(PARAMETER)
  if (!value?.startsWith('/')) {
    return DEFAULT_DESTINATION
  }

  // Parsed like the browser does it, which for example treats "/\example.com" as another site.
  const url = parseAddress(value)
  if (
    url?.origin !== window.location.origin ||
    // Also after parsing, because "/.//example.com" only then becomes "//example.com", another site.
    url.pathname.startsWith('//') ||
    url.pathname.toLowerCase().startsWith(LOGIN_PATH)
  ) {
    return DEFAULT_DESTINATION
  }

  return url.pathname + url.search + url.hash
}

function parseAddress(address: string): URL | undefined {
  try {
    return new URL(address, window.location.origin)
  } catch {
    return undefined
  }
}
