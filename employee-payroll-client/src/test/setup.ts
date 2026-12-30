import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Testing Library only does this by itself when the test functions are global.
afterEach(cleanup)

// jsdom does not implement these. Like a browser, the stand-ins focus the first button and return the focus on close.
// Keeping the focus inside the dialog and the Escape key are the browser's work and are not tested here.
const focusBeforeDialog = new WeakMap<HTMLDialogElement, Element | null>()
HTMLDialogElement.prototype.showModal = function () {
  focusBeforeDialog.set(this, document.activeElement)
  this.open = true
  this.querySelector('button')?.focus()
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
  const previous = focusBeforeDialog.get(this)
  if (previous instanceof HTMLElement) previous.focus()
  this.dispatchEvent(new Event('close'))
}
window.scrollTo = vi.fn()
