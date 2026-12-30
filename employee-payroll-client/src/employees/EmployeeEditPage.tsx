import { useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getEmployee, updateEmployee } from '../api/employees.ts'
import { ApiError } from '../api/errors.ts'
import { LoadError } from '../components/LoadError.tsx'
import { Loading } from '../components/Loading.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { useApiQuery } from '../hooks/useApiQuery.ts'
import { noticeState } from '../hooks/useNotice.ts'
import { EmployeeForm } from './EmployeeForm.tsx'
import { EmployeeNotFound } from './EmployeeNotFound.tsx'
import { toFormValues } from './employeeValidation.ts'

export function EmployeeEditPage() {
  const { id = '' } = useParams()

  return (
    <>
      <PageHeader title="Edit employee" />
      {/* The key starts over for another employee, so one employee's input can never be saved to another. */}
      <EmployeeEditor key={id} id={id} />
    </>
  )
}

function EmployeeEditor({ id }: { id: string }) {
  const navigate = useNavigate()
  const load = useCallback((signal: AbortSignal) => getEmployee(id, signal), [id])
  const { data: employee, error, retry } = useApiQuery(load)
  const resultsRef = useRef<HTMLElement>(null)

  function handleRetry() {
    // The button disappears, so keep the keyboard focus nearby.
    resultsRef.current?.focus()
    retry()
  }

  function renderResults() {
    if (error instanceof ApiError && error.status === 404) {
      return <EmployeeNotFound />
    }
    if (error) {
      return <LoadError error={error} onRetry={handleRetry} />
    }
    if (!employee) {
      return <Loading label="Loading employee…" />
    }

    return (
      <EmployeeForm
        initialValues={toFormValues(employee)}
        submitLabel="Save changes"
        save={(request) => updateEmployee(id, request)}
        onSaved={({ fullName }) => navigate('/employees', { state: noticeState(`${fullName} was updated.`) })}
      />
    )
  }

  return (
    <section className="results" aria-label="Employee" ref={resultsRef} tabIndex={-1}>
      {renderResults()}
    </section>
  )
}
