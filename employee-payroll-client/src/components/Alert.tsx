import type { ReactNode } from 'react'

interface AlertProps {
  variant: 'error' | 'warning' | 'success'
  title?: string
  children: ReactNode
}

/** A message about the page or the last action. Screen readers announce it when it appears. */
export function Alert({ variant, title, children }: AlertProps) {
  return (
    // "alert" interrupts the screen reader, so it is only for errors.
    <div className={`alert alert-${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      {title && <p className="alert-title">{title}</p>}
      {children}
    </div>
  )
}
