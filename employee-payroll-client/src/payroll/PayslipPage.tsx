import { useCallback, useEffect, useRef } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/errors.ts'
import { getPayslip } from '../api/payslips.ts'
import { Alert } from '../components/Alert.tsx'
import { LoadError } from '../components/LoadError.tsx'
import { Loading } from '../components/Loading.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { EmployeeNotFound } from '../employees/EmployeeNotFound.tsx'
import { useApiQuery } from '../hooks/useApiQuery.ts'
import { getCurrentMonth } from '../utils/dates.ts'
import { MonthField } from './MonthField.tsx'
import { PayslipDetails } from './PayslipDetails.tsx'
import { isMonth } from './payslipMonth.ts'

export function PayslipPage() {
  const { id = '' } = useParams()
  // The address holds the month, so Back, Forward, reload and shared links all work.
  const [searchParams, setSearchParams] = useSearchParams()
  const monthInAddress = searchParams.get('month')
  const month = isMonth(monthInAddress) ? monthInAddress : getCurrentMonth()
  const resultsRef = useRef<HTMLElement>(null)

  // Only a missing or malformed month is replaced. The payslip of the current month is already loading then,
  // so correcting the address sends no second request.
  useEffect(() => {
    if (monthInAddress !== month) {
      setSearchParams({ month }, { replace: true })
    }
  }, [monthInAddress, month, setSearchParams])

  const load = useCallback((signal: AbortSignal) => getPayslip(id, month, signal), [id, month])
  const { data: payslip, error, isLoading, retry } = useApiQuery(load)

  if (error instanceof ApiError && error.status === 404) {
    return (
      <>
        <PageHeader title="Payslip" />
        <EmployeeNotFound />
      </>
    )
  }

  function handleRetry() {
    // The button disappears, so keep the keyboard focus nearby.
    resultsRef.current?.focus()
    retry()
  }

  function renderResults() {
    // Also hides the previous payslip, so its amounts are never mistaken for the chosen month.
    if (isLoading) {
      return <Loading label="Loading payslip…" />
    }
    if (error instanceof ApiError && (error.status === 400 || error.status === 409)) {
      return <PayslipUnavailable error={error} />
    }
    if (error || !payslip) {
      return <LoadError error={error} onRetry={handleRetry} />
    }
    return <PayslipDetails payslip={payslip} />
  }

  return (
    <>
      <PageHeader
        title="Payslip"
        actions={
          <Link className="button" to="/employees">
            Back to employees
          </Link>
        }
      />
      <MonthField month={month} onChange={(newMonth) => setSearchParams({ month: newMonth })} />
      <section className="results" aria-label="Payslip" ref={resultsRef} tabIndex={-1}>
        {renderResults()}
      </section>
    </>
  )
}

/** The API refused this employee or month, so trying again does not help. Its messages say why. */
function PayslipUnavailable({ error }: { error: ApiError }) {
  const monthErrors = error.problem?.errors?.month
  const reason = error.status === 409 ? error.problem?.detail : monthErrors?.join(' ')

  return (
    <Alert variant="warning" title="No payslip for this month">
      <p>{reason ?? 'A payslip cannot be issued for this employee and month.'}</p>
    </Alert>
  )
}
