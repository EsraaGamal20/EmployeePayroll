import type { ReactNode } from 'react'
import { Toast } from './Toast.tsx'

interface AlertProps {
  variant: 'error' | 'warning' | 'success'
  title?: string
  /** Makes the message a toast that can be dismissed. For notifications, see `useNotification`. */
  onDismiss?: () => void
  children: ReactNode
}

/** A message about the page or the last action. Screen readers announce it when it appears. */
export function Alert({ variant, title, onDismiss, children }: AlertProps) {
  if (onDismiss) {
    return (
      <Toast variant={variant} title={title} onDismiss={onDismiss}>
        {children}
      </Toast>
    )
  }

  return (
    // "alert" interrupts the screen reader, so it is only for errors.
    <div className={`alert alert-${variant}`} role={variant === 'error' ? 'alert' : 'status'}>
      {title && <p className="alert-title">{title}</p>}
      {children}
    </div>
  )
}
