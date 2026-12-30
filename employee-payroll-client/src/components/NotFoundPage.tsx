import { Link } from 'react-router'
import { PageHeader } from './PageHeader.tsx'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <p>There is no page at this address.</p>
      <Link to="/employees">Go to employees</Link>
    </>
  )
}
