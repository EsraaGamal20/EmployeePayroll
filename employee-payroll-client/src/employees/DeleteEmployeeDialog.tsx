import { useState } from 'react'
import { deleteEmployee } from '../api/employees.ts'
import { ApiError, isAbortError } from '../api/errors.ts'
import type { Employee } from '../api/types.ts'
import { Alert } from '../components/Alert.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { RequestError } from '../components/RequestError.tsx'
import { useNotification } from '../hooks/useNotification.ts'

interface DeleteEmployeeDialogProps {
  /** The dialog is open while there is an employee. */
  employee: Employee | undefined
  onCancel: () => void
  onDeleted: (employee: Employee) => void
  /** The employee was already gone, for example because someone else deleted them. */
  onNotFound: (employee: Employee) => void
}

/** Asks for confirmation and deletes the employee. After a failure it stays open, so the user can try again. */
export function DeleteEmployeeDialog({ employee, onCancel, onDeleted, onNotFound }: DeleteEmployeeDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useNotification<unknown>()

  async function handleConfirm() {
    if (!employee || isDeleting) {
      return
    }

    setError(undefined)
    setIsDeleting(true)
    try {
      await deleteEmployee(employee.id)
      onDeleted(employee)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        onNotFound(employee)
      } else if (!isAbortError(error)) {
        if (!(error instanceof ApiError)) {
          console.error(error)
        }
        setError(error)
      }
    } finally {
      setIsDeleting(false)
    }
  }

  function handleCancel() {
    setError(undefined)
    onCancel()
  }

  return (
    <ConfirmDialog
      open={employee !== undefined}
      title={`Delete ${employee?.fullName ?? 'employee'}?`}
      confirmLabel="Delete"
      busyLabel={isDeleting ? 'Deleting…' : undefined}
      error={error !== undefined && <DeleteError error={error} onDismiss={() => setError(undefined)} />}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    >
      This permanently deletes the employee and cannot be undone.
    </ConfirmDialog>
  )
}

function DeleteError({ error, onDismiss }: { error: unknown; onDismiss: () => void }) {
  if (error instanceof ApiError && error.status === 409) {
    return (
      <Alert variant="error" title="The employee was not deleted" onDismiss={onDismiss}>
        <p>{error.problem?.detail ?? 'The request conflicts with the current data. Try again in a moment.'}</p>
      </Alert>
    )
  }

  return (
    <RequestError
      error={error}
      networkMessage="Check your connection, then try again."
      message="The employee could not be deleted. Try again in a moment."
      onDismiss={onDismiss}
    />
  )
}
