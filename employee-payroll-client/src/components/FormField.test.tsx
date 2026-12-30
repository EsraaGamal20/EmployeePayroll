import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { FormField } from './FormField.tsx'

test('clicking the label focuses the control', async () => {
  render(<FormField label="Email">{(control) => <input {...control} />}</FormField>)

  await userEvent.click(screen.getByText('Email'))

  expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus()
})

test('an optional field without messages has no extra attributes', () => {
  render(<FormField label="Email">{(control) => <input {...control} />}</FormField>)

  const input = screen.getByRole('textbox')
  expect(input).not.toBeRequired()
  expect(input).not.toHaveAttribute('aria-invalid')
  expect(input).not.toHaveAttribute('aria-describedby')
})

test('the error and hint describe the control, and the star is not part of its name', () => {
  render(
    <FormField label="Email" required hint="Used for payslips." error="Enter an email.">
      {(control) => <input {...control} />}
    </FormField>,
  )

  const input = screen.getByRole('textbox', { name: 'Email' })
  expect(input).toBeRequired()
  expect(input).toBeInvalid()
  expect(input).toHaveAccessibleDescription('Enter an email. Used for payslips.')
})

test('works with a select', () => {
  render(
    <FormField label="Status">
      {(control) => (
        <select {...control}>
          <option>Active</option>
        </select>
      )}
    </FormField>,
  )

  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('Active')
})

test('an error is announced only on request, because a form moves the focus to its first error', () => {
  const { rerender } = render(
    <FormField label="Month" error="Wrong">
      {(control) => <input {...control} />}
    </FormField>,
  )
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  rerender(
    <FormField label="Month" error="Wrong" announceError>
      {(control) => <input {...control} />}
    </FormField>,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Wrong')
  expect(screen.getByLabelText('Month')).toHaveAccessibleDescription('Wrong')
})
