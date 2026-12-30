import { Link } from 'react-router'
import { Alert } from '../components/Alert.tsx'

interface EmployeeNotFoundProps {
  /** Only after a failed save. In place of an employee, the message has to stay. */
  onDismiss?: () => void
}

export function EmployeeNotFound({ onDismiss }: EmployeeNotFoundProps) {
  return (
    <Alert variant="error" title="Employee not found" onDismiss={onDismiss}>
      <p>This employee does not exist. They may have been deleted.</p>
      <Link to="/employees">Back to employees</Link>
    </Alert>
  )
}
