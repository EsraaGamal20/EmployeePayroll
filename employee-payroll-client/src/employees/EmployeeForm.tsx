import { useEffect, useMemo, useRef, useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import { listDepartments } from '../api/employees.ts'
import { ApiError } from '../api/errors.ts'
import type { Employee, EmployeeRequest } from '../api/types.ts'
import { Alert } from '../components/Alert.tsx'
import { Combobox } from '../components/Combobox.tsx'
import { DecimalInput } from '../components/DecimalInput.tsx'
import { FormField } from '../components/FormField.tsx'
import { RequestError } from '../components/RequestError.tsx'
import { useApiQuery } from '../hooks/useApiQuery.ts'
import { useFieldErrors } from '../hooks/useFieldErrors.ts'
import { useLeaveField } from '../hooks/useLeaveField.ts'
import { useNotification } from '../hooks/useNotification.ts'
import { getToday } from '../utils/dates.ts'
import { toDepartmentOptions } from './departments.ts'
import { EmployeeNotFound } from './EmployeeNotFound.tsx'
import { readSaveErrors } from './employeeSaveErrors.ts'
import {
  checkEmail,
  validateEmployee,
  type EmployeeField,
  type EmployeeFormValues,
} from './employeeValidation.ts'

interface EmployeeFormProps {
  initialValues: EmployeeFormValues
  submitLabel: string
  /** Sends the request. If it fails, the form explains why and keeps the input. */
  save: (request: EmployeeRequest) => Promise<Employee>
  onSaved: (employee: Employee) => void
}

export function EmployeeForm({ initialValues, submitLabel, save, onSaved }: EmployeeFormProps) {
  const [values, setValues] = useState(initialValues)
  const { formRef, fieldErrors, showFieldErrors, showFieldError, clearFieldError } = useFieldErrors<EmployeeField>()
  const [saveError, setSaveError] = useNotification<unknown>()
  const [isSaving, setIsSaving] = useState(false)
  const isMounted = useRef(false)
  const departmentRef = useRef<HTMLInputElement>(null)
  const departmentQuery = useApiQuery(listDepartments)
  const departments = useMemo(
    () => toDepartmentOptions(initialValues.department, departmentQuery.data ?? []),
    [initialValues.department, departmentQuery.data],
  )

  const handleEmailBlur = useLeaveField((email) => {
    const message = checkEmail(email)
    // A valid email keeps its message, because that can be from the API, such as for an email already in use.
    if (message) {
      showFieldError('email', message)
    }
  })

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (isSaving) {
      return
    }

    setSaveError(undefined)
    const result = validateEmployee(values, getToday())
    if (!result.isValid) {
      showFieldErrors(result.errors)
      return
    }

    showFieldErrors({})
    setIsSaving(true)
    try {
      const employee = await save(result.request)
      // If the user has left the page, do not pull them back to the list.
      if (isMounted.current) {
        onSaved(employee)
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        console.error(error)
      }
      setIsSaving(false)
      setSaveError(error)
      showFieldErrors(readSaveErrors(error).fields)
    }
  }

  function changeField(field: EmployeeField, value: string) {
    // A change made while saving would not be saved, so it must not look as if it was.
    if (!isSaving) {
      setValues({ ...values, [field]: value })
      clearFieldError(field)
    }
  }

  function retryDepartments() {
    // The button disappears, so keep the keyboard focus nearby.
    departmentRef.current?.focus()
    departmentQuery.retry()
  }

  /** The props that the other inputs and the select share. */
  function control(field: EmployeeField) {
    return {
      name: field,
      value: values[field],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => changeField(field, event.target.value),
    }
  }

  return (
    // The browser's own validation is off, because its messages differ from the API's rules.
    // Lengths have no maxLength attribute, because it would cut off pasted text without telling the user.
    <form ref={formRef} className="employee-form" noValidate autoComplete="off" onSubmit={handleSubmit}>
      <p className="form-note">Fields marked * are required.</p>
      <FormField label="Full name" required error={fieldErrors.fullName}>
        {(props) => <input {...props} {...control('fullName')} />}
      </FormField>
      <FormField label="Email" required error={fieldErrors.email}>
        {(props) => <input {...props} {...control('email')} type="text" inputMode="email" onBlur={handleEmailBlur} />}
      </FormField>
      <FormField label="Job title" required error={fieldErrors.jobTitle}>
        {(props) => <input {...props} {...control('jobTitle')} />}
      </FormField>
      <FormField label="Department" required error={fieldErrors.department}>
        {(props) => (
          <>
            <Combobox
              {...props}
              ref={departmentRef}
              name="department"
              value={values.department}
              onChange={(department) => changeField('department', department)}
              options={departments}
              listLabel="Departments"
              emptyMessage={departmentQuery.isLoading ? 'Loading departments…' : 'No matching department. You can enter a new one.'}
            />
            {departmentQuery.error !== undefined && (
              <p className="field-error" role="alert">
                The department suggestions could not be loaded. You can still enter a department.{' '}
                <button type="button" className="link-button-danger" onClick={retryDepartments}>
                  Try again
                </button>
              </p>
            )}
          </>
        )}
      </FormField>
      <FormField label="Hire date" required error={fieldErrors.hireDate}>
        {(props) => <input {...props} {...control('hireDate')} type="date" max={getToday()} />}
      </FormField>
      <FormField
        label="Base monthly salary"
        required
        hint="Digits and a decimal point only, such as 12500.50."
        error={fieldErrors.baseMonthlySalary}
      >
        {(props) => (
          <DecimalInput
            {...props}
            name="baseMonthlySalary"
            value={values.baseMonthlySalary}
            onChange={(salary) => changeField('baseMonthlySalary', salary)}
          />
        )}
      </FormField>
      <FormField label="Status" required error={fieldErrors.status}>
        {(props) => (
          <select {...props} {...control('status')}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        )}
      </FormField>
      {saveError !== undefined && <SaveError error={saveError} onDismiss={() => setSaveError(undefined)} />}
      <div className="form-actions">
        {/* aria-disabled keeps the keyboard focus here while saving. handleSubmit ignores further submits. */}
        <button type="submit" className="button button-primary" aria-disabled={isSaving}>
          {submitLabel}
        </button>
        <Link className="button" to="/employees">
          Cancel
        </Link>
        <span role="status">{isSaving && 'Saving…'}</span>
      </div>
    </form>
  )
}

/** Field errors are shown at their fields, so this covers only the rest. */
function SaveError({ error, onDismiss }: { error: unknown; onDismiss: () => void }) {
  if (error instanceof ApiError && error.status === 404) {
    return <EmployeeNotFound onDismiss={onDismiss} />
  }

  const { fields, others } = readSaveErrors(error)
  if (others.length > 0) {
    return (
      <Alert variant="error" title="The employee was not saved" onDismiss={onDismiss}>
        {others.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </Alert>
    )
  }
  if (Object.keys(fields).length > 0) {
    return null
  }

  return (
    <RequestError
      error={error}
      networkMessage="Check your connection, then save again. What you entered is still here."
      message="The employee could not be saved. What you entered is still here, so you can try again."
      onDismiss={onDismiss}
    />
  )
}
