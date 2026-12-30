import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import type { Employee } from '../api/types.ts'
import { deferred } from '../test/deferred.ts'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch, jsonResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'

const CREATE = '/employees/new'
const EDIT = '/employees/0190-1/edit'

const inDepartments = (...names: string[]): Employee[] =>
  names.map((department, index) => ({ ...mona, id: String(index), department }))
const everyone = () => pageOf(inDepartments('R&D', 'Finance', 'Human Resources', 'Finance', 'finance'))

const department = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Department' })
/** Without the options of the status field. */
function options() {
  const list = screen.queryByRole('listbox', { name: 'Departments' })
  return list ? within(list).queryAllByRole('option').map((option) => option.textContent) : []
}
const activeOption = () => document.getElementById(department().getAttribute('aria-activedescendant') ?? '')?.textContent
const save = (name = 'Add employee') => userEvent.click(screen.getByRole('button', { name }))

async function openCreateForm() {
  const fetchMock = fakeFetch(everyone())
  renderApp(CREATE)
  await userEvent.click(department())
  await screen.findByRole('option', { name: 'Finance' })
  return fetchMock
}

describe('list', () => {
  test('offers each department of the existing employees once, in order', async () => {
    const fetchMock = await openCreateForm()

    expect(options()).toEqual(['Finance', 'Human Resources', 'R&D'])
    expect(screen.getByRole('listbox', { name: 'Departments' })).toHaveAttribute('id', department().getAttribute('aria-controls'))
    expect(department()).toHaveAttribute('aria-expanded', 'true')
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['http://api.test/api/employees?page=1&pageSize=100'])
  })

  test('includes the employees on later pages', async () => {
    const fetchMock = fakeFetch(
      pageOf(inDepartments('Sales'), { totalPages: 2 }),
      pageOf(inDepartments('Legal'), { page: 2, totalPages: 2 }),
    )
    renderApp(CREATE)
    await userEvent.click(department())

    await waitFor(() => expect(options()).toEqual(['Legal', 'Sales']))
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/employees?page=2&pageSize=100')
  })

  test('is filtered with every key, ignoring case', async () => {
    await openCreateForm()

    await userEvent.type(department(), 'N')
    expect(options()).toEqual(['Finance', 'Human Resources'])
    await userEvent.type(department(), 'c')
    expect(options()).toEqual(['Finance'])
    await userEvent.type(department(), '{Backspace}{Backspace}r&')
    expect(options()).toEqual(['R&D'])
  })

  test('says that a new department can be entered if nothing matches', async () => {
    await openCreateForm()

    await userEvent.type(department(), 'xyz')

    expect(options()).toEqual([])
    expect(screen.getByText('No matching department. You can enter a new one.')).toHaveRole('status')
  })

  test('says that it is loading, not that nothing was found', async () => {
    const answer = deferred<Response>()
    fakeFetch().mockReturnValueOnce(answer.promise)
    renderApp(CREATE)

    await userEvent.type(department(), 'fin')
    expect(screen.getByText('Loading departments…')).toBeInTheDocument()

    answer.resolve(everyone())
    expect(await screen.findByRole('option', { name: 'Finance' })).toBeInTheDocument()
    expect(screen.queryByText('Loading departments…')).not.toBeInTheDocument()
  })

  test('can be loaded again after an error', async () => {
    const fetchMock = fakeFetch()
    renderApp(CREATE)
    expect(await screen.findByRole('alert')).toHaveTextContent('The department suggestions could not be loaded. You can still enter a department.')

    fetchMock.mockResolvedValueOnce(everyone())
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(department()).toHaveFocus()
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    await userEvent.click(department())
    expect(options()).toHaveLength(3)
  })
})

describe('choosing', () => {
  test('a click fills the field, closes the list and keeps the focus', async () => {
    await openCreateForm()

    await userEvent.click(screen.getByRole('option', { name: 'Human Resources' }))

    expect(department()).toHaveValue('Human Resources')
    expect(department()).toHaveFocus()
    expect(department()).toHaveAttribute('aria-expanded', 'false')
    expect(options()).toEqual([])
  })

  test('arrow keys move through the options and around the ends, and Enter chooses without submitting', async () => {
    await openCreateForm()
    await userEvent.keyboard('{Escape}{ArrowDown}')
    expect(activeOption()).toBe('Finance')

    await userEvent.keyboard('{ArrowUp}')
    expect(activeOption()).toBe('R&D')
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    expect(activeOption()).toBe('Human Resources')
    await userEvent.keyboard('{Enter}')

    expect(department()).toHaveValue('Human Resources')
    expect(options()).toEqual([])
    expect(screen.getByRole('textbox', { name: 'Full name' })).toBeValid()
  })

  test('Arrow Up opens the list at the last option', async () => {
    await openCreateForm()

    await userEvent.keyboard('{Escape}{ArrowUp}')

    expect(activeOption()).toBe('R&D')
  })

  test('typing removes the highlight, so Enter cannot choose an option that has moved', async () => {
    await openCreateForm()

    await userEvent.keyboard('{ArrowDown}{ArrowDown}n')

    expect(activeOption()).toBeUndefined()
  })

  test('Escape and leaving the field close the list and keep the text', async () => {
    await openCreateForm()
    await userEvent.type(department(), 'fin{Escape}')
    expect(options()).toEqual([])

    await userEvent.type(department(), 'a')
    expect(options()).toEqual(['Finance'])
    await userEvent.tab()

    expect(options()).toEqual([])
    expect(department()).toHaveValue('fina')
  })
})

describe('saving', () => {
  async function fillOtherFields() {
    await userEvent.type(screen.getByLabelText(/Full name/), 'Mona Hassan')
    await userEvent.type(screen.getByLabelText(/Email/), 'mona@example.com')
    await userEvent.type(screen.getByLabelText(/Job title/), 'Engineer')
    await userEvent.type(screen.getByLabelText(/Hire date/), '2024-01-02')
    await userEvent.type(screen.getByLabelText(/Base monthly salary/), '1000')
  }
  const sentDepartment = (fetchMock: ReturnType<typeof fakeFetch>, call: number) =>
    JSON.parse(String(fetchMock.mock.calls[call][1]?.body)).department

  test('a new department is sent as typed, without outer spaces', async () => {
    const fetchMock = await openCreateForm()
    await userEvent.type(department(), ' Marketing ')
    expect(screen.getByText('No matching department. You can enter a new one.')).toHaveRole('status')
    await fillOtherFields()

    fetchMock.mockResolvedValueOnce(jsonResponse(mona, 201)).mockResolvedValueOnce(pageOf([mona]))
    await save()

    await screen.findByText('Mona Hassan was added.')
    expect(sentDepartment(fetchMock, 1)).toBe('Marketing')
  })

  test('the first employee can be created in an empty database', async () => {
    const fetchMock = fakeFetch(pageOf([]))
    renderApp(CREATE)
    await userEvent.click(department())
    expect(await screen.findByText('No matching department. You can enter a new one.')).toBeInTheDocument()
    expect(options()).toEqual([])
    await userEvent.type(department(), 'Engineering')
    await fillOtherFields()

    fetchMock.mockResolvedValueOnce(jsonResponse(mona, 201)).mockResolvedValueOnce(pageOf([mona]))
    await save()

    await screen.findByText('Mona Hassan was added.')
    expect(sentDepartment(fetchMock, 1)).toBe('Engineering')
  })

  test('an employee can move to a new department, even if the list cannot be loaded', async () => {
    const fetchMock = fakeFetch(jsonResponse(mona))
    renderApp(EDIT)
    await screen.findByText(/The department suggestions could not be loaded/)
    await userEvent.clear(department())
    await userEvent.type(department(), 'Marketing')

    fetchMock.mockResolvedValueOnce(jsonResponse(mona)).mockResolvedValueOnce(pageOf([mona]))
    await save('Save changes')

    await screen.findByText('Mona Hassan was updated.')
    expect(sentDepartment(fetchMock, 2)).toBe('Marketing')
  })

  test('saving does not wait for the list', async () => {
    const fetchMock = fakeFetch(jsonResponse(mona))
    fetchMock.mockReturnValueOnce(deferred<Response>().promise)
    renderApp(EDIT)
    await waitFor(() => expect(department()).toHaveValue('R&D'))

    fetchMock.mockResolvedValueOnce(jsonResponse(mona)).mockResolvedValueOnce(pageOf([mona]))
    await save('Save changes')

    await screen.findByText('Mona Hassan was updated.')
    expect(sentDepartment(fetchMock, 2)).toBe('R&D')
  })

  test.each([
    ['   ', 'Enter the department.'],
    ['a'.repeat(101), 'The department must be 100 characters or fewer.'],
  ])('"%s" is explained and sends nothing', async (text, message) => {
    const fetchMock = await openCreateForm()
    await userEvent.type(department(), text)

    await save()

    expect(department()).toBeInvalid()
    expect(department()).toHaveAccessibleDescription(message)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
