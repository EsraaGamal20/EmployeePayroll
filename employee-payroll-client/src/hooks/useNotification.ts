import { useCallback, useEffect, useState } from 'react'

export const NOTIFICATION_MS = 10_000

/**
 * Like `useState`, but the value disappears after 10 seconds. For messages about the last action, not for content that
 * the page needs. Every call has its own timer. Showing another value starts a new one, and `undefined` dismisses it.
 */
export function useNotification<T>(initialValue?: T): [T | undefined, (value: T | undefined) => void] {
  // The object is new for every notification, so showing an equal value again also restarts the timer.
  const [notification, setNotification] = useState({ value: initialValue })

  useEffect(() => {
    if (notification.value === undefined) {
      return
    }

    const timer = setTimeout(() => setNotification({ value: undefined }), NOTIFICATION_MS)
    return () => clearTimeout(timer)
  }, [notification])

  const show = useCallback((value: T | undefined) => setNotification({ value }), [])
  return [notification.value, show]
}
