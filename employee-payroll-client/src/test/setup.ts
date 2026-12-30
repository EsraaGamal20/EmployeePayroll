import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { saveSession } from '../auth/session.ts'
import { TEST_SESSION } from './session.ts'

// Testing Library only does this by itself when the test functions are global.
afterEach(cleanup)

// Every test starts logged in, because all pages except the login page need it.
beforeEach(() => {
  sessionStorage.clear()
  saveSession(TEST_SESSION)
})

// jsdom implements neither these nor the scrolling below. Like a browser, the stand-ins focus the first button and return the focus on close.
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
Element.prototype.scrollIntoView = vi.fn()
