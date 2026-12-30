import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { Alert } from './Alert.tsx'
import { ConfirmDialog } from './ConfirmDialog.tsx'

const onConfirm = vi.fn<() => void>()
const onCancel = vi.fn<() => void>()

function Example() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        title="Delete employee?"
        confirmLabel="Delete"
        onConfirm={() => {
          onConfirm()
          setOpen(false)
        }}
        onCancel={() => {
          onCancel()
          setOpen(false)
        }}
      >
        This cannot be undone.
      </ConfirmDialog>
    </>
  )
}

async function openDialog() {
  onConfirm.mockClear()
  onCancel.mockClear()
  render(<Example />)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  return screen.getByRole<HTMLDialogElement>('dialog')
}

test('opens as a modal with a name and description', async () => {
  const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')

  const dialog = await openDialog()

  expect(showModal).toHaveBeenCalledTimes(1)
  expect(dialog).toHaveAccessibleName('Delete employee?')
  expect(dialog).toHaveAccessibleDescription('This cannot be undone.')
  showModal.mockRestore()
})

test('cancel closes the dialog without confirming', async () => {
  await openDialog()

  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(onCancel).toHaveBeenCalledTimes(1)
  expect(onConfirm).not.toHaveBeenCalled()
})

test('confirm closes the dialog without cancelling', async () => {
  await openDialog()

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(onConfirm).toHaveBeenCalledTimes(1)
  expect(onCancel).not.toHaveBeenCalled()
})

test('closing by the browser, as the Escape key does, counts as cancel and allows reopening', async () => {
  const dialog = await openDialog()

  dialog.close()

  expect(onCancel).toHaveBeenCalledTimes(1)
  expect(onConfirm).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('while busy it shows progress and can be neither confirmed nor closed', async () => {
  onConfirm.mockClear()
  onCancel.mockClear()
  render(
    <ConfirmDialog open title="Delete?" confirmLabel="Delete" busyLabel="Deleting…" onConfirm={onConfirm} onCancel={onCancel}>
      This cannot be undone.
    </ConfirmDialog>,
  )
  const dialog = screen.getByRole<HTMLDialogElement>('dialog')

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  const escape = createEvent('cancel', dialog, { cancelable: true })
  fireEvent(dialog, escape)
  expect(escape.defaultPrevented).toBe(true)
  // Browsers do not let a page block Escape forever.
  dialog.close()

  expect(dialog.open).toBe(true)
  expect(screen.getByRole('status')).toHaveTextContent('Deleting…')
  expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true')
  expect(onConfirm).not.toHaveBeenCalled()
  expect(onCancel).not.toHaveBeenCalled()
})

test('an error is announced inside the dialog', () => {
  render(
    <ConfirmDialog
      open
      title="Delete?"
      confirmLabel="Delete"
      error={<Alert variant="error">It failed.</Alert>}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      This cannot be undone.
    </ConfirmDialog>,
  )

  expect(screen.getByRole('dialog')).toContainElement(screen.getByRole('alert'))
})
