import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useNotification } from './useNotification.ts'

interface Notice {
  text: string
  variant: 'success' | 'warning'
}

/** Navigation state that makes the next page show a success message. */
export function noticeState(notice: string) {
  return { notice }
}

interface NoticeControls {
  notice: Notice | undefined
  showNotice: (notice: Notice) => void
  clearNotice: () => void
}

/** The page's message about the last action. It starts with the one sent with the navigation to this page. */
export function useNotice(): NoticeControls {
  const { pathname, search, state } = useLocation()
  const navigate = useNavigate()
  const [initialNotice] = useState<Notice | undefined>(() => {
    const text = readNotice(state)
    return text ? { text, variant: 'success' } : undefined
  })
  const [notice, setNotice] = useNotification(initialNotice)

  // The browser keeps the state in its history, so without this the message would return on reload or Back.
  useEffect(() => {
    if (readNotice(state)) {
      navigate({ pathname, search }, { replace: true, state: null })
    }
  }, [navigate, pathname, search, state])

  return { notice, showNotice: setNotice, clearNotice: () => setNotice(undefined) }
}

function readNotice(state: unknown): string | undefined {
  return typeof state === 'object' && state !== null && 'notice' in state && typeof state.notice === 'string'
    ? state.notice
    : undefined
}
