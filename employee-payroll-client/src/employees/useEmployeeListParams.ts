import { useCallback, useLayoutEffect, useRef } from 'react'
import { useLocation, useSearchParams, type Location } from 'react-router'
import {
  hasFilters,
  NO_FILTERS,
  readListParams,
  writeListParams,
  type EmployeeFilterValues,
  type EmployeeListParams,
} from './employeeListParams.ts'

/**
 * The list's filters and page. The address holds them, so Back, Forward, reload and shared links all work.
 *
 * @param onChange Called when the user changes a filter or the page, but not for a corrected page.
 */
export function useEmployeeListParams(onChange: () => void) {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const latestParamsRef = useLatestParams(location)

  function changeFilters(changes: Partial<EmployeeFilterValues>) {
    onChange()
    latestParamsRef.current = { ...latestParamsRef.current, ...changes, page: 1 }
    setSearchParams(writeListParams(latestParamsRef.current))
  }

  function clearFilters() {
    if (hasFilters(latestParamsRef.current)) {
      changeFilters(NO_FILTERS)
    }
  }

  function changePage(newPage: number) {
    onChange()
    latestParamsRef.current = { ...latestParamsRef.current, page: newPage }
    setSearchParams(writeListParams(latestParamsRef.current))
  }

  /** Replaces a page past the end with the last one. For an effect, which must run again when this function changes. */
  const correctPage = useCallback(
    (lastPage: number) => {
      const shownParams = readListParams(new URLSearchParams(location.search))
      // If the user has already asked for something else, there is nothing to correct.
      if (isSameList(latestParamsRef.current, shownParams)) {
        latestParamsRef.current = { ...shownParams, page: lastPage }
        setSearchParams(writeListParams(latestParamsRef.current), { replace: true })
      }
    },
    // The whole location, to check again if the user's change led back to the same list.
    [location, setSearchParams, latestParamsRef],
  )

  return { params: readListParams(searchParams), changeFilters, clearFilters, changePage, correctPage }
}

/**
 * The filters and page including a change that is not rendered yet. The router renders a new address in a transition,
 * so for a moment the page still has the old values. Building the next address from those would undo the last change.
 */
function useLatestParams(location: Location) {
  const latestParamsRef = useRef(readListParams(new URLSearchParams(location.search)))

  // Only when the page shows a new address, for example after Back. Other renders can still have old values.
  useLayoutEffect(() => {
    latestParamsRef.current = readListParams(new URLSearchParams(location.search))
  }, [location])

  return latestParamsRef
}

function isSameList(a: EmployeeListParams, b: EmployeeListParams): boolean {
  return writeListParams(a).toString() === writeListParams(b).toString()
}
