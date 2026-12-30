import { Link } from 'react-router'
import type { Employee } from '../api/types.ts'
import { formatDate, formatMoney } from '../utils/format.ts'

interface EmployeeTableProps {
  employees: Employee[]
  onDelete: (employee: Employee) => void
}

/**
 * Small screens show each row as a card, with `data-label` as the visible label.
 * That uses CSS display values which make some browsers forget it is a table, so the roles are set explicitly.
 */
export function EmployeeTable({ employees, onDelete }: EmployeeTableProps) {
  return (
    <table className="employee-table" role="table" aria-label="Employees">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader">Full name</th>
          <th role="columnheader">Email</th>
          <th role="columnheader">Job title</th>
          <th role="columnheader">Department</th>
          <th role="columnheader">Hire date</th>
          <th role="columnheader" className="number">
            Base monthly salary
          </th>
          <th role="columnheader">Status</th>
          <th role="columnheader">Actions</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {employees.map((employee) => (
          <EmployeeRow key={employee.id} employee={employee} onDelete={onDelete} />
        ))}
      </tbody>
    </table>
  )
}

function EmployeeRow({ employee, onDelete }: { employee: Employee; onDelete: (employee: Employee) => void }) {
  const employeePath = `/employees/${employee.id}`

  return (
    <tr role="row">
      <th role="rowheader" scope="row">
        {employee.fullName}
      </th>
      <td role="cell" data-label="Email" className="email">
        {employee.email}
      </td>
      <td role="cell" data-label="Job title" className="text">
        {employee.jobTitle}
      </td>
      <td role="cell" data-label="Department" className="text">
        {employee.department}
      </td>
      <td role="cell" data-label="Hire date" className="date">
        {formatDate(employee.hireDate)}
      </td>
      <td role="cell" data-label="Base monthly salary" className="number">
        {formatMoney(employee.baseMonthlySalary)}
      </td>
      <td role="cell" data-label="Status">
        <span className={employee.status === 'Active' ? 'status status-active' : 'status status-inactive'}>
          {employee.status}
        </span>
      </td>
      <td role="cell" data-label="Actions">
        <div className="row-actions">
          <Link to={`${employeePath}/edit`} aria-label={`Edit ${employee.fullName}`}>
            Edit
          </Link>
          <Link to={`${employeePath}/payslip`} aria-label={`Payslip for ${employee.fullName}`}>
            Payslip
          </Link>
          <button
            type="button"
            className="link-button-danger"
            aria-label={`Delete ${employee.fullName}`}
            onClick={() => onDelete(employee)}
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  )
}
