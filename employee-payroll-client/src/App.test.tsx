import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test } from 'vitest'
import App from './App.tsx'
import { fakeFetch } from './test/fakeFetch.ts'

// These tests are about routes, so pages that load data keep waiting for it.
beforeEach(() => {
  fakeFetch().mockReturnValue(new Promise(() => {}))
})

function renderAt(address: string) {
  render(
    <MemoryRouter initialEntries={[address]}>
      <App />
    </MemoryRouter>,
  )
}

test.each([
  ['/', 'Employees'],
  ['/employees', 'Employees'],
  ['/employees/new', 'Add employee'],
  ['/employees/0190-1/edit', 'Edit employee'],
  ['/employees/0190-1/payslip?month=2026-03', 'Payslip'],
  ['/unknown', 'Page not found'],
  ['/employees/0190-1/unknown', 'Page not found'],
])('%s shows the page "%s"', (address, title) => {
  renderAt(address)

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
  expect(document.title).toBe(`${title} – Employee Payroll`)
  expect(screen.getByRole('link', { name: 'Employee Payroll' })).toBeInTheDocument()
})

test.each(['/employees', '/employees/new'])('the navigation marks Employees as active at %s', (address) => {
  renderAt(address)

  expect(screen.getByRole('link', { name: 'Employees' })).toHaveAttribute('aria-current', 'page')
})

test('the navigation marks nothing as active on an unknown page', () => {
  renderAt('/unknown')

  expect(screen.getByRole('link', { name: 'Employees' })).not.toHaveAttribute('aria-current')
})

test('the unknown page links back to the employees', async () => {
  renderAt('/unknown')

  await userEvent.click(screen.getByRole('link', { name: 'Go to employees' }))

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Employees')
})

test.each(['/', '/employees'])('focus stays at the top when the app opens at %s', (address) => {
  renderAt(address)

  expect(document.body).toHaveFocus()
})

test('focus moves to the content after navigation', async () => {
  renderAt('/employees')

  await userEvent.click(screen.getByRole('link', { name: 'Add employee' }))

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Add employee')
  expect(screen.getByRole('main')).toHaveFocus()
})

test('the skip link is first in the tab order and targets the content', async () => {
  renderAt('/employees')

  await userEvent.tab()

  const skipLink = screen.getByRole('link', { name: 'Skip to content' })
  expect(skipLink).toHaveFocus()
  expect(skipLink).toHaveAttribute('href', `#${screen.getByRole('main').id}`)
})
