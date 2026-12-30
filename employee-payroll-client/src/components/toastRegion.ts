const EXIT_MS = 200

/** Holds the toasts of the whole app, so they stack and never overlap. */
export const toastRegion = document.createElement('div')
toastRegion.className = 'toast-region'

/**
 * Puts the toasts on top of the page. An open dialog blocks everything outside it, also for screen readers,
 * so the toasts move into it. Call this whenever a dialog opens or closes.
 */
export function placeToastRegion() {
  const parent = document.querySelector('dialog[open]') ?? document.body
  if (toastRegion.parentElement !== parent) {
    parent.append(toastRegion)
  }
}

/** Call this while React is removing the toast. Shows it a moment longer, only as a picture that fades out. */
export function fadeOut(toast: HTMLElement) {
  const next = toast.nextSibling

  // React has removed it by then. If not, this was only the extra effect run of StrictMode.
  queueMicrotask(() => {
    if (toast.isConnected || !('animate' in toast) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    toast.inert = true
    toast.querySelector('[role]')?.removeAttribute('role')
    toastRegion.insertBefore(toast, next?.parentNode === toastRegion ? next : null)
    toast.animate({ opacity: 0, transform: 'translateX(1.5rem)' }, EXIT_MS).onfinish = () => toast.remove()
  })
}
