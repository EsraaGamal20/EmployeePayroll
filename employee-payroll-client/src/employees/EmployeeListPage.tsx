import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams, type Location } from 'react-router'
import { listEmployees } from '../api/employees.ts'
import type { Employee, PagedResult } from '../api/types.ts'
import { Alert } from '../components/Alert.tsx'
import { LoadError } from '../components/LoadError.tsx'
import { Loading } from '../components/Loading.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { Pagination } from '../components/Pagination.tsx'
import { useApiQuery } from '../hooks/useApiQuery.ts'
import { useNotice } from '../hooks/useNotice.ts'
import { DeleteEmployeeDialog } from './DeleteEmployeeDialog.tsx'
import { EmployeeFilters } from './EmployeeFilters.tsx'
import {
  hasFilters,
  NO_FILTERS,
  readListParams,
  writeListParams,
  type EmployeeFilterValues,
  type EmployeeListParams,
} from './employeeListParams.ts'
import { EmployeeTable } from './EmployeeTable.tsx'

const PAGE_SIZE = 10

export function EmployeeListPage() {
  // The address holds the filters and page, so Back, Forward, reload and shared links all work.
  const [searchParams, setSearchParams] = useSearchParams()
  const { search, department, status, page } = readListParams(searchParams)
  const filters: EmployeeFilterValues = { search, department, status }
  const location = useLocation()
  const latestParamsRef = useLatestParams(location)
  const { notice, showNotice, clearNotice } = useNotice()
  const resultsRef = useRef<HTMLElement>(null)
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee>()
  const [removedCount, setRemovedCount] = useState(0)

  const { data, error, isLoading, retry } = useEmployeeList({ search, department, status, page })

  // The page can be past the end, for example from an old link. Show the last one instead.
  const lastPage = data ? Math.max(1, data.totalPages) : undefined
  const isPastEnd = !isLoading && !error && lastPage !== undefined && page > lastPage
  useEffect(() => {
    // If the user has already asked for something else, these results are outdated and there is nothing to correct.
    if (isPastEnd && isSameList(latestParamsRef.current, { search, department, status, page })) {
      latestParamsRef.current = { search, department, status, page: lastPage }
      setSearchParams(writeListParams(latestParamsRef.current), { replace: true })
    }
    // The location is included to check again if the user's change led back to the same list.
  }, [isPastEnd, search, department, status, page, lastPage, setSearchParams, latestParamsRef, location])

  // Runs after the dialog has closed and returned the focus to the "Delete" button, which is about to disappear.
  useEffect(() => {
    if (removedCount > 0) {
      resultsRef.current?.focus({ preventScroll: true })
      // The message is at the top, and the deleted row can be far below it.
      window.scrollTo(0, 0)
    }
  }, [removedCount])

  function handleFiltersChange(changes: Partial<EmployeeFilterValues>) {
    clearNotice()
    latestParamsRef.current = { ...latestParamsRef.current, ...changes, page: 1 }
    setSearchParams(writeListParams(latestParamsRef.current))
  }

  function handleClear() {
    if (hasFilters(latestParamsRef.current)) {
      handleFiltersChange(NO_FILTERS)
    }
  }

  function handlePageChange(newPage: number) {
    clearNotice()
    latestParamsRef.current = { ...latestParamsRef.current, page: newPage }
    setSearchParams(writeListParams(latestParamsRef.current))
  }

  function handleRetry() {
    // The button disappears, so keep the keyboard focus nearby.
    resultsRef.current?.focus()
    retry()
  }

  function handleDeleted({ fullName }: Employee) {
    showNotice({ text: `${fullName} was deleted.`, variant: 'success' })
    refreshAfterRemoval()
  }

  function handleNotFound({ fullName }: Employee) {
    showNotice({
      text: `${fullName} no longer exists. They may have been deleted already. The list is being refreshed.`,
      variant: 'warning',
    })
    refreshAfterRemoval()
  }

  function refreshAfterRemoval() {
    setEmployeeToDelete(undefined)
    setRemovedCount((count) => count + 1)
    // If this was the only employee on the last page, the page is now past the end and is corrected above.
    retry()
  }

  function renderResults() {
    if (error) {
      return <LoadError error={error} onRetry={handleRetry} />
    }
    if (!data || isPastEnd) {
      return <Loading label="Loading employees…" />
    }

    return (
      <>
        <p className="results-summary" role="status">
          {isLoading ? 'Updating…' : describeResults(data)}
        </p>
        {data.items.length > 0 ? (
          <div className={isLoading ? 'table-container refreshing' : 'table-container'} aria-busy={isLoading}>
            <EmployeeTable employees={data.items} onDelete={setEmployeeToDelete} />
          </div>
        ) : (
          !isLoading && <NoEmployees isFiltered={hasFilters(filters)} />
        )}
        <Pagination page={page} totalPages={data.totalPages} onPageChange={handlePageChange} />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Employees"
        actions={
          <Link className="button button-primary" to="/employees/new">
            Add employee
          </Link>
        }
      />
      {notice && <Alert variant={notice.variant}>{notice.text}</Alert>}
      <EmployeeFilters filters={filters} onChange={handleFiltersChange} onClear={handleClear} />
      <section className="results" aria-label="Results" ref={resultsRef} tabIndex={-1}>
        {renderResults()}
      </section>
      <DeleteEmployeeDialog
        employee={employeeToDelete}
        onCancel={() => setEmployeeToDelete(undefined)}
        onDeleted={handleDeleted}
        onNotFound={handleNotFound}
      />
    </>
  )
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

function useEmployeeList({ search, department, status, page }: EmployeeListParams) {
  const load = useCallback(
    (signal: AbortSignal) => listEmployees({ search, department, status, page, pageSize: PAGE_SIZE }, signal),
    [search, department, status, page],
  )
  return useApiQuery(load)
}

function describeResults({ items, page, pageSize, totalCount }: PagedResult<Employee>): string {
  if (items.length === 0) {
    return 'No employees found'
  }

  const first = (page - 1) * pageSize + 1
  return `Showing ${first}–${first + items.length - 1} of ${totalCount}`
}

function NoEmployees({ isFiltered }: { isFiltered: boolean }) {
  return (
    <div className="empty-state">
      {isFiltered ? (
        <>
          <h2>No matching employees</h2>
          <p>Change or clear the filters. The department must be the full name.</p>
        </>
      ) : (
        <>
          <h2>No employees yet</h2>
          <p>Use “Add employee” to create the first one.</p>
        </>
      )}
    </div>
  )
}
