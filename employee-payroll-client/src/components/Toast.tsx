import { useLayoutEffect, useRef, type AnimationEvent, type FocusEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { fadeOut, placeToastRegion, toastRegion } from './toastRegion.ts'

type ToastVariant = 'error' | 'warning' | 'success'

interface ToastProps {
  variant: ToastVariant
  title?: string
  onDismiss: () => void
  children: ReactNode
}

const ICON_PATHS: Record<ToastVariant, string> = {
  success: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.6 14.6-4.2-4.2 1.6-1.6 2.6 2.6 5.8-5.8 1.6 1.6-7.4 7.4Z',
  error: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.2 5h2.4v6.5h-2.4V7Zm0 8h2.4v2.4h-2.4V15Z',
  warning: 'M12 2.5 1 21.5h22L12 2.5Zm-1.2 7h2.4v5.5h-2.4V9.5Zm0 7h2.4v2.4h-2.4v-2.4Z',
}

/** A notification that floats over the page. Used through `Alert`. */
export function Toast({ variant, title, onDismiss, children }: ToastProps) {
  const toastRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<Element | null>(null)

  useLayoutEffect(() => {
    placeToastRegion()
    const toast = toastRef.current
    return () => {
      if (toast) {
        if (toast.contains(document.activeElement)) {
          returnFocus(previousFocusRef.current)
        }
        fadeOut(toast)
      }
    }
  }, [])

  function handleFocus({ relatedTarget }: FocusEvent) {
    if (!toastRef.current?.contains(relatedTarget)) {
      previousFocusRef.current = relatedTarget
    }
  }

  // Moving the toast into or out of a dialog would play the entrance again.
  function handleAnimationEnd({ currentTarget }: AnimationEvent<HTMLElement>) {
    currentTarget.style.animation = 'none'
  }

  return createPortal(
    <div
      ref={toastRef}
      className={`toast toast-${variant}`}
      onFocus={handleFocus}
      onAnimationEnd={handleAnimationEnd}
    >
      <svg className="toast-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={ICON_PATHS[variant]} />
      </svg>
      {/* "alert" interrupts the screen reader, so it is only for errors. */}
      <div className="toast-content" role={variant === 'error' ? 'alert' : 'status'}>
        {title && <p className="alert-title">{title}</p>}
        {children}
      </div>
      <button type="button" className="toast-close" aria-label="Dismiss message" onClick={onDismiss}>
        <span aria-hidden="true">×</span>
      </button>
    </div>,
    toastRegion,
  )
}

/** Back to where the user was before the toast, or to the start of the content if that is gone. */
function returnFocus(previous: Element | null) {
  if (previous instanceof HTMLElement && previous.isConnected) {
    previous.focus({ preventScroll: true })
  } else {
    const fallback = document.querySelector<HTMLElement>('dialog[open] button') ?? document.querySelector('main')
    fallback?.focus({ preventScroll: true })
  }
}
