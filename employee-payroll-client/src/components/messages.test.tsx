import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Alert } from './Alert.tsx'
import { Loading } from './Loading.tsx'

test.each([
  ['error', 'alert'],
  ['warning', 'status'],
  ['success', 'status'],
] as const)('a message of type %s is announced as %s', (variant, role) => {
  render(
    <Alert variant={variant} title="Title">
      <p>Message</p>
    </Alert>,
  )

  expect(screen.getByRole(role)).toHaveTextContent('TitleMessage')
})

test('loading is announced with its label', () => {
  render(<Loading label="Loading employees…" />)

  expect(screen.getByRole('status')).toHaveTextContent('Loading employees…')
})
