import { useNavigate } from 'react-router'
import { createEmployee } from '../api/employees.ts'
import { PageHeader } from '../components/PageHeader.tsx'
import { noticeState } from '../hooks/useNotice.ts'
import { EmployeeForm } from './EmployeeForm.tsx'
import { NEW_EMPLOYEE } from './employeeValidation.ts'

export function EmployeeCreatePage() {
  const navigate = useNavigate()

  return (
    <>
      <PageHeader title="Add employee" />
      <EmployeeForm
        initialValues={NEW_EMPLOYEE}
        submitLabel="Add employee"
        save={createEmployee}
        onSaved={({ fullName }) => navigate('/employees', { state: noticeState(`${fullName} was added.`) })}
      />
    </>
  )
}
