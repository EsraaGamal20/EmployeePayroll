import { useEffect, useRef, useState } from 'react'

/** The error messages at a form's fields. `showFieldErrors` moves the focus to the first invalid field in `formRef`. */
export function useFieldErrors<Field extends string>() {
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})
  const [invalidSubmitCount, setInvalidSubmitCount] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)

  // Runs after the errors are on the page, so screen readers read the error together with the field.
  useEffect(() => {
    if (invalidSubmitCount > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
  }, [invalidSubmitCount])

  /** Replaces all messages. Without any, the focus stays where it is. */
  function showFieldErrors(errors: Partial<Record<Field, string>>) {
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setInvalidSubmitCount((count) => count + 1)
    }
  }

  /** Shows one message and keeps the others. The focus stays where it is. */
  function showFieldError(field: Field, message: string) {
    setFieldErrors((errors) => ({ ...errors, [field]: message }))
  }

  function clearFieldError(field: Field) {
    setFieldErrors({ ...fieldErrors, [field]: undefined })
  }

  return { formRef, fieldErrors, showFieldErrors, showFieldError, clearFieldError }
}
