import { Link } from 'react-router'
import { Alert } from '../components/Alert.tsx'

export function EmployeeNotFound() {
  return (
    <Alert variant="error" title="Employee not found">
      <p>This employee does not exist. They may have been deleted.</p>
      <Link to="/employees">Back to employees</Link>
    </Alert>
  )
}
