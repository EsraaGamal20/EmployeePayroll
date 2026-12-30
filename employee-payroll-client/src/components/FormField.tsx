import { useId, type ReactNode } from 'react'

/** Attributes that connect an input to its label, hint and error. */
interface ControlProps {
  id: string
  'aria-required': boolean | undefined
  'aria-invalid': boolean | undefined
  'aria-describedby': string | undefined
}

interface FormFieldProps {
  label: string
  required?: boolean
  hint?: string
  error?: string
  /** For an error that appears while the focus stays in the field. Forms move the focus to the field instead. */
  announceError?: boolean
  /** Renders the input, select or other control. It must spread the given props onto it. */
  children: (controlProps: ControlProps) => ReactNode
}

export function FormField({ label, required, hint, error, announceError, children }: FormFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ')

  return (
    <div className="form-field">
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="required-mark" aria-hidden="true">
            {' *'}
          </span>
        )}
      </label>
      {children({
        id,
        'aria-required': required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error" role={announceError ? 'alert' : undefined}>
          {error}
        </p>
      )}
    </div>
  )
}
