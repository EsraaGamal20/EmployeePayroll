import { useEffect, useId, useRef, type ReactNode, type SyntheticEvent } from 'react'
import { placeToastRegion } from './toastRegion.ts'

interface ConfirmDialogProps {
  /** Keep the dialog rendered and change this, so the browser can return focus when it closes. */
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  /** Shown while the confirmed action runs. The dialog can then neither be confirmed again nor closed by the user. */
  busyLabel?: string
  /** Why the action failed, usually an `Alert`. */
  error?: ReactNode
  onConfirm: () => void
  onCancel: () => void
}

/** Asks before an action that cannot be undone. The parent closes it by changing `open`. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busyLabel,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const isBusy = busyLabel !== undefined
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()

  // Only showModal() keeps focus inside the dialog and blocks the page behind it. The "open" attribute does not.
  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog?.open) {
      dialog?.showModal()
    } else if (!open && dialog?.open) {
      dialog.close()
    }
    placeToastRegion()
  }, [open])

  // If the page is left while the dialog is open, the toasts must not disappear with it.
  useEffect(() => placeToastRegion, [])

  function handleEscape(event: SyntheticEvent) {
    if (isBusy) {
      event.preventDefault()
    }
  }

  function handleClose() {
    if (!open) {
      return
    }

    // Still open for the parent, so the browser closed it, for example with the Escape key.
    if (isBusy) {
      // Browsers let a repeated Escape through. Open it again, so the result of the action is not missed.
      dialogRef.current?.showModal()
    } else {
      onCancel()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={handleEscape}
      onClose={handleClose}
    >
      <h2 id={titleId}>{title}</h2>
      <div id={messageId}>{children}</div>
      {error}
      <div className="dialog-actions">
        <span role="status">{busyLabel}</span>
        {/* First, so it gets the initial focus and Enter does not confirm by accident. */}
        {/* Both use aria-disabled, because "disabled" would drop the keyboard focus. */}
        <button type="button" className="button" aria-disabled={isBusy} onClick={isBusy ? undefined : onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="button button-danger"
          aria-disabled={isBusy}
          onClick={isBusy ? undefined : onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
