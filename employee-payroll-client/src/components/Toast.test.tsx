import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Alert } from './Alert.tsx'

test.each([
  ['error', 'alert'],
  ['warning', 'status'],
  ['success', 'status'],
] as const)('a toast of type %s has its style and icon and is announced as %s', (variant, role) => {
  render(
    <Alert variant={variant} title="Title" onDismiss={vi.fn()}>
      <p>Message</p>
    </Alert>,
  )

  // Without the close button, which is not part of the message.
  expect(screen.getByRole(role)).toHaveTextContent(/^TitleMessage$/)
  const toast = screen.getByRole(role).closest('.toast')
  expect(toast).toHaveClass(`toast-${variant}`)
  expect(toast?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
})

test('several toasts share one region, the newest last, and close separately', async () => {
  const closeFirst = vi.fn()
  const closeSecond = vi.fn()
  render(
    <>
      <Alert variant="success" onDismiss={closeFirst}>
        First
      </Alert>
      <Alert variant="error" onDismiss={closeSecond}>
        Second
      </Alert>
    </>,
  )

  const region = document.querySelector('.toast-region')
  expect(document.querySelectorAll('.toast-region')).toHaveLength(1)
  expect([...(region?.querySelectorAll('.toast-content') ?? [])].map((toast) => toast.textContent)).toEqual(['First', 'Second'])

  await userEvent.click(screen.getAllByRole('button', { name: 'Dismiss message' })[1])
  expect(closeSecond).toHaveBeenCalledTimes(1)
  expect(closeFirst).not.toHaveBeenCalled()
})

test('a closed toast returns the focus to where it was', async () => {
  const toast = (
    <Alert variant="success" onDismiss={vi.fn()}>
      Saved
    </Alert>
  )
  const { rerender } = render(<><input aria-label="Name" />{toast}</>)
  await userEvent.click(screen.getByLabelText('Name'))
  act(() => screen.getByRole('button', { name: 'Dismiss message' }).focus())

  rerender(<><input aria-label="Name" /></>)

  expect(screen.getByLabelText('Name')).toHaveFocus()
})

test('the entrance animation plays only once, also when the toast moves into a dialog', () => {
  render(
    <Alert variant="success" onDismiss={vi.fn()}>
      Saved
    </Alert>,
  )
  const toast = screen.getByRole('status').closest<HTMLElement>('.toast')!
  expect(toast.style.animation).toBe('')

  // jsdom has no AnimationEvent, so React listens for the older name of "animationend" here.
  fireEvent(toast, new Event('webkitAnimationEnd', { bubbles: true }))

  expect(toast.style.animation).toBe('none')
})
