import { useEffect, useRef, useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/errors.ts'
import type { Employee, EmployeeRequest } from '../api/types.ts'
import { Alert } from '../components/Alert.tsx'
import { FormField } from '../components/FormField.tsx'
import { RequestError } from '../components/RequestError.tsx'
import { getToday } from '../utils/dates.ts'
import { EmployeeNotFound } from './EmployeeNotFound.tsx'
import { readSaveErrors } from './employeeSaveErrors.ts'
import {
  validateEmployee,
  type EmployeeField,
  type EmployeeFieldErrors,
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
  const [fieldErrors, setFieldErrors] = useState<EmployeeFieldErrors>({})
  const [saveError, setSaveError] = useState<unknown>()
  const [isSaving, setIsSaving] = useState(false)
  const [invalidSubmitCount, setInvalidSubmitCount] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)
  const isMounted = useRef(false)

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  // Runs after the errors are on the page, so screen readers read the error together with the field.
  useEffect(() => {
    if (invalidSubmitCount > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
  }, [invalidSubmitCount])

  function showFieldErrors(errors: EmployeeFieldErrors) {
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setInvalidSubmitCount((count) => count + 1)
    }
  }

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

    setFieldErrors({})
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

  /** The props that every input and the select share. */
  function control(field: EmployeeField) {
    return {
      name: field,
      value: values[field],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        // A change made while saving would not be saved, so it must not look as if it was.
        if (!isSaving) {
          setValues({ ...values, [field]: event.target.value })
          setFieldErrors({ ...fieldErrors, [field]: undefined })
        }
      },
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
        {(props) => <input {...props} {...control('email')} type="text" inputMode="email" />}
      </FormField>
      <FormField label="Job title" required error={fieldErrors.jobTitle}>
        {(props) => <input {...props} {...control('jobTitle')} />}
      </FormField>
      <FormField label="Department" required error={fieldErrors.department}>
        {(props) => <input {...props} {...control('department')} />}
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
        {/* Not type="number", which hides invalid text from the form and changes the amount on scroll. */}
        {(props) => <input {...props} {...control('baseMonthlySalary')} type="text" inputMode="decimal" />}
      </FormField>
      <FormField label="Status" required error={fieldErrors.status}>
        {(props) => (
          <select {...props} {...control('status')}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        )}
      </FormField>
      {/* Next to the button, because the top of the form can be out of view on a small screen. */}
      {saveError !== undefined && <SaveError error={saveError} />}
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
function SaveError({ error }: { error: unknown }) {
  if (error instanceof ApiError && error.status === 404) {
    return <EmployeeNotFound />
  }

  const { fields, others } = readSaveErrors(error)
  if (others.length > 0) {
    return (
      <Alert variant="error" title="The employee was not saved">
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
    />
  )
}
