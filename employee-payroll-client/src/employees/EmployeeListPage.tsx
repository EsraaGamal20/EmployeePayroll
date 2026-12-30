import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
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
import { hasFilters, type EmployeeListParams } from './employeeListParams.ts'
import { EmployeeTable } from './EmployeeTable.tsx'
import { useEmployeeListParams } from './useEmployeeListParams.ts'

const PAGE_SIZE = 10

export function EmployeeListPage() {
  const { notice, showNotice, clearNotice } = useNotice()
  const { params, changeFilters, clearFilters, changePage, correctPage } = useEmployeeListParams(clearNotice)
  const resultsRef = useRef<HTMLElement>(null)
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee>()
  const [removedCount, setRemovedCount] = useState(0)

  const { data, error, isLoading, retry } = useEmployeeList(params)

  // The page can be past the end, for example from an old link. Show the last one instead.
  const lastPage = data ? Math.max(1, data.totalPages) : undefined
  const isPastEnd = !isLoading && !error && lastPage !== undefined && params.page > lastPage
  useEffect(() => {
    if (isPastEnd) {
      correctPage(lastPage)
    }
  }, [isPastEnd, lastPage, correctPage])

  // Runs after the dialog has closed and returned the focus to the "Delete" button, which is about to disappear.
  useEffect(() => {
    if (removedCount > 0) {
      resultsRef.current?.focus({ preventScroll: true })
      // The list starts at the top, and the deleted row can be far below it.
      window.scrollTo(0, 0)
    }
  }, [removedCount])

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
          !isLoading && <NoEmployees isFiltered={hasFilters(params)} />
        )}
        <Pagination page={params.page} totalPages={data.totalPages} onPageChange={changePage} />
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
      {notice && (
        <Alert variant={notice.variant} onDismiss={clearNotice}>
          {notice.text}
        </Alert>
      )}
      <EmployeeFilters filters={params} onChange={changeFilters} onClear={clearFilters} />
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
