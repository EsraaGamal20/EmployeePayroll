import { useEffect, useEffectEvent, useRef, type FocusEvent } from 'react'

/**
 * Returns an `onBlur` handler that calls `onLeave` with the input's text when the user leaves the input.
 *
 * If a mouse press takes the focus away, it waits until the click is over. An error that appears earlier can move
 * the pressed button or link away from the mouse, and the browser would then drop the click.
 */
export function useLeaveField(onLeave: (value: string) => void) {
  const isMousePressed = useRef(false)
  const waitingValue = useRef<string>(undefined)
  const leave = useEffectEvent(onLeave)

  useEffect(() => {
    let timer: number | undefined

    function handleMouseDown(event: MouseEvent) {
      isMousePressed.current = event.button === 0
    }

    function handleRelease() {
      isMousePressed.current = false
      // The click event comes right after this one.
      timer = window.setTimeout(() => {
        if (waitingValue.current !== undefined) {
          leave(waitingValue.current)
          waitingValue.current = undefined
        }
      })
    }

    // Capturing, so that no handler on the page can hide these events. Dragging a link ends without a mouseup.
    window.addEventListener('mousedown', handleMouseDown, true)
    window.addEventListener('mouseup', handleRelease, true)
    window.addEventListener('dragend', handleRelease, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousedown', handleMouseDown, true)
      window.removeEventListener('mouseup', handleRelease, true)
      window.removeEventListener('dragend', handleRelease, true)
    }
  }, [])

  return (event: FocusEvent<HTMLInputElement>) => {
    // Switching to another window also causes a blur, but the input stays the active element.
    if (document.activeElement === event.target) {
      return
    }
    if (isMousePressed.current) {
      waitingValue.current = event.target.value
    } else {
      onLeave(event.target.value)
    }
  }
}
