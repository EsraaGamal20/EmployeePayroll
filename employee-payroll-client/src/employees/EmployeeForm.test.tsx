import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { deferred } from '../test/deferred.ts'
import { mona, pageOf } from '../test/employees.ts'
import { fakeFetch as fakeAnyFetch, jsonResponse, problemResponse } from '../test/fakeFetch.ts'
import { renderApp } from '../test/renderApp.tsx'

const LIST = '/employees'
const CREATE = '/employees/new'
const EDIT = '/employees/0190-1/edit'
const INVALID_EMAIL = 'Enter a valid email address, such as name@example.com.'

/** Answers the form's request for the departments, and leaves only the other requests to the returned mock. */
function fakeFetch(...responses: Response[]) {
  const fetchMock = fakeAnyFetch(...responses)
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
    url.includes('pageSize=100') ? Promise.resolve(pageOf([mona])) : fetchMock(url, init),
  )
  return fetchMock
}

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const department = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Department' })
const hireDate = () => screen.getByLabelText<HTMLInputElement>(/^Hire date/)
const status = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Status' })
const button = (name: string) => screen.getByRole('button', { name })

function inputs() {
  return {
    fullName: field('Full name').value,
    email: field('Email').value,
    jobTitle: field('Job title').value,
    department: department().value,
    hireDate: hireDate().value,
    baseMonthlySalary: field('Base monthly salary').value,
    status: status().value,
  }
}

const filled = {
  fullName: 'Mona Hassan',
  email: 'mona@example.com',
  jobTitle: 'Engineer',
  department: 'R&D',
  hireDate: '2024-02-29',
  baseMonthlySalary: '12500.50',
  status: 'Active',
}

async function fillForm() {
  await userEvent.type(field('Full name'), filled.fullName)
  await userEvent.type(field('Email'), filled.email)
  await userEvent.type(field('Job title'), filled.jobTitle)
  await userEvent.type(department(), filled.department)
  await userEvent.click(await screen.findByRole('option', { name: filled.department }))
  fireEvent.change(hireDate(), { target: { value: filled.hireDate } })
  await userEvent.type(field('Base monthly salary'), filled.baseMonthlySalary)
}

describe('create', () => {
  test('starts empty with the status Active', () => {
    fakeFetch()
    renderApp(CREATE)

    expect(inputs()).toEqual({
      fullName: '',
      email: '',
      jobTitle: '',
      department: '',
      hireDate: '',
      baseMonthlySalary: '',
      status: 'Active',
    })
  })

  test('sends the employee once, then shows the list with a message that does not come back', async () => {
    const fetchMock = fakeFetch(jsonResponse(mona, 201), pageOf([mona]))
    const { address, navigationState } = renderApp(CREATE)

    await fillForm()
    await userEvent.click(button('Add employee'))

    expect(await screen.findByText('Mona Hassan was added.')).toBeInTheDocument()
    expect(address()).toBe(LIST)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/employees')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(
      '{"fullName":"Mona Hassan","email":"mona@example.com","jobTitle":"Engineer","department":"R&D",' +
        '"hireDate":"2024-02-29","status":"Active","baseMonthlySalary":12500.5}',
    )

    await screen.findByRole('table')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(navigationState()).toBeNull()
  })

  test('invalid input is explained at the fields, sends nothing and focuses the first problem', async () => {
    const fetchMock = fakeFetch()
    renderApp(CREATE)
    await userEvent.type(field('Full name'), 'Mona Hassan')
    await userEvent.type(field('Base monthly salary'), '1000.555')

    await userEvent.click(button('Add employee'))

    expect(field('Full name')).toBeValid()
    expect(field('Email')).toHaveFocus()
    expect(field('Email')).toBeInvalid()
    expect(field('Email')).toHaveAccessibleDescription(INVALID_EMAIL)
    expect(field('Base monthly salary')).toHaveAccessibleDescription(/^The salary must have at most two decimal places\./)
    expect(field('Base monthly salary')).toHaveValue('1000.555')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('the salary field takes only a number, which is what is sent', async () => {
    const fetchMock = fakeFetch(jsonResponse(mona, 201), pageOf([mona]))
    renderApp(CREATE)
    await fillForm()
    const salary = field('Base monthly salary')

    await userEvent.clear(salary)
    await userEvent.type(salary, '-15e0a00.50')
    await userEvent.paste('abc')
    expect(salary).toHaveValue('15000.50')
    await userEvent.click(button('Add employee'))

    expect(await screen.findByText('Mona Hassan was added.')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][1]?.body).toContain('"baseMonthlySalary":15000.5}')
  })

  test('changing a field removes its error only', async () => {
    fakeFetch()
    renderApp(CREATE)
    await userEvent.click(button('Add employee'))

    await userEvent.type(field('Full name'), 'M')

    expect(field('Full name')).toBeValid()
    expect(field('Email')).toBeInvalid()
  })

  test('cancel returns to the list without saving', async () => {
    const fetchMock = fakeFetch(pageOf([mona]))
    const { address } = renderApp(CREATE)
    await userEvent.type(field('Full name'), 'Someone')

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await screen.findByRole('table')

    expect(address()).toBe(LIST)
    expect(fetchMock.mock.calls.map(([, init]) => init?.method)).toEqual(['GET'])
  })
})

describe('leaving the email', () => {
  test('shows no error until the user leaves the field', async () => {
    fakeFetch()
    renderApp(CREATE)
    expect(field('Email')).toBeValid()

    await userEvent.type(field('Email'), 'mona')

    expect(field('Email')).toBeValid()
  })

  test.each(['', '   ', 'mona', 'mona@example'])('explains "%s", also when leaving with the keyboard', async (email) => {
    fakeFetch()
    renderApp(CREATE)
    await userEvent.click(field('Email'))
    if (email) await userEvent.keyboard(email)

    await userEvent.tab()

    expect(field('Email')).toBeInvalid()
    expect(field('Email')).toHaveAccessibleDescription(INVALID_EMAIL)
    // The focus moves on, and the other fields are not checked yet.
    expect(field('Job title')).toHaveFocus()
    expect(screen.getAllByText(/^Enter /)).toHaveLength(1)
  })

  test('explains an invalid email after a click elsewhere', async () => {
    fakeFetch()
    renderApp(CREATE)
    await userEvent.type(field('Email'), 'mona')

    await userEvent.click(field('Job title'))

    await waitFor(() => expect(field('Email')).toHaveAccessibleDescription(INVALID_EMAIL))
    expect(field('Job title')).toHaveFocus()
  })

  test('waits for the end of a click, so that the error cannot move the clicked button', async () => {
    fakeFetch()
    renderApp(CREATE)
    const user = userEvent.setup()
    await user.type(field('Email'), 'mona')

    await user.pointer({ target: field('Job title'), keys: '[MouseLeft>]' })
    expect(field('Email')).not.toHaveFocus()
    expect(field('Email')).toBeValid()
    await user.pointer('[/MouseLeft]')

    await waitFor(() => expect(field('Email')).toBeInvalid())
  })

  test('a corrected email loses the error, and a new mistake is explained again', async () => {
    fakeFetch()
    renderApp(CREATE)
    await userEvent.type(field('Email'), 'mona')
    await userEvent.tab()
    expect(field('Email')).toBeInvalid()

    await userEvent.type(field('Email'), '@example.com')
    expect(field('Email')).toBeValid()
    await userEvent.tab()
    expect(field('Email')).toBeValid()

    await userEvent.clear(field('Email'))
    await userEvent.tab()
    expect(field('Email')).toHaveAccessibleDescription(INVALID_EMAIL)
  })

  test('submitting with Enter still checks the email', async () => {
    const fetchMock = fakeFetch()
    renderApp(CREATE)
    await fillForm()
    await userEvent.clear(field('Email'))

    await userEvent.type(field('Email'), 'mona{Enter}')

    expect(field('Email')).toHaveAccessibleDescription(INVALID_EMAIL)
    expect(field('Email')).toHaveFocus()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('works in the edit form', async () => {
    fakeFetch(jsonResponse(mona))
    renderApp(EDIT)
    await screen.findByRole('button', { name: 'Save changes' })

    await userEvent.clear(field('Email'))
    await userEvent.tab()

    expect(field('Email')).toHaveAccessibleDescription(INVALID_EMAIL)
  })
})

describe('saving', () => {
  test('shows progress, and ignores further submits and changes', async () => {
    const answer = deferred<Response>()
    const fetchMock = fakeFetch()
    fetchMock.mockReturnValueOnce(answer.promise).mockResolvedValueOnce(pageOf([mona]))
    renderApp(CREATE)
    await fillForm()

    await userEvent.dblClick(button('Add employee'))
    await userEvent.type(field('Full name'), ' changed{Enter}')

    expect(screen.getByText('Saving…')).toBeInTheDocument()
    expect(button('Add employee')).toHaveAttribute('aria-disabled', 'true')
    expect(field('Full name')).toHaveValue('Mona Hassan')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    answer.resolve(jsonResponse(mona, 201))
    expect(await screen.findByText('Mona Hassan was added.')).toBeInTheDocument()
  })

  test('a save that finishes after leaving does not navigate', async () => {
    const answer = deferred<Response>()
    fakeFetch().mockReturnValueOnce(answer.promise)
    const { address } = renderApp(CREATE)
    await fillForm()
    await userEvent.click(button('Add employee'))

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await act(async () => answer.resolve(jsonResponse(mona, 201)))

    expect(address()).toBe(LIST)
    expect(screen.queryByText('Mona Hassan was added.')).not.toBeInTheDocument()
  })
})

describe('failed saves keep the input', () => {
  test('400 shows each message at its field, and the rest above the buttons', async () => {
    fakeFetch(
      problemResponse(400, {
        title: 'One or more validation errors occurred.',
        errors: { jobTitle: ['Bad title.'], hireDate: ['Bad date.', 'Really.'], '': ['Bad request body.'] },
      }),
    )
    renderApp(CREATE)
    await fillForm()

    await userEvent.click(button('Add employee'))

    expect(await screen.findByRole('alert')).toHaveTextContent('The employee was not savedBad request body.')
    expect(field('Job title')).toHaveAccessibleDescription('Bad title.')
    expect(field('Job title')).toHaveFocus()
    expect(hireDate()).toHaveAccessibleDescription('Bad date. Really.')
    expect(inputs()).toEqual(filled)
  })

  test('409 is shown at the email', async () => {
    const detail = 'An employee with this email already exists.'
    fakeFetch(problemResponse(409, { title: 'Conflict', detail }))
    renderApp(CREATE)
    await fillForm()

    await userEvent.click(button('Add employee'))

    await waitFor(() => expect(field('Email')).toHaveAccessibleDescription(detail))
    expect(field('Email')).toHaveFocus()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(inputs()).toEqual(filled)

    // The format is valid, but the problem remains.
    await userEvent.tab()
    expect(field('Email')).toHaveAccessibleDescription(detail)
  })

  test('500 shows a reference but no technical text', async () => {
    fakeFetch(problemResponse(500, { title: 'Internal text' }))
    renderApp(CREATE)
    await fillForm()

    await userEvent.click(button('Add employee'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Reference for support: 00-abc-01')
    expect(screen.queryByText(/Internal text/)).not.toBeInTheDocument()
    expect(inputs()).toEqual(filled)
    expect(button('Add employee')).toHaveAttribute('aria-disabled', 'false')
  })

  test('after a lost connection the same input can be saved again', async () => {
    const fetchMock = fakeFetch()
    renderApp(CREATE)
    await fillForm()

    await userEvent.click(button('Add employee'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
    expect(inputs()).toEqual(filled)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock.mockResolvedValueOnce(jsonResponse(mona, 201)).mockResolvedValueOnce(pageOf([mona]))
    await userEvent.click(button('Add employee'))

    expect(await screen.findByText('Mona Hassan was added.')).toBeInTheDocument()
    expect(fetchMock.mock.calls[1][1]?.body).toBe(fetchMock.mock.calls[0][1]?.body)
  })
})

describe('edit', () => {
  test('loads the employee and fills every field', async () => {
    const fetchMock = fakeFetch(jsonResponse({ ...mona, status: 'Inactive' }))
    renderApp(EDIT)
    expect(screen.getByText('Loading employee…')).toBeInTheDocument()

    await screen.findByRole('button', { name: 'Save changes' })

    expect(inputs()).toEqual({ ...filled, baseMonthlySalary: '12500.5', status: 'Inactive' })
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/employees/0190-1')
  })

  test('the salary field takes only a number', async () => {
    fakeFetch(jsonResponse(mona))
    renderApp(EDIT)
    await screen.findByRole('button', { name: 'Save changes' })

    await userEvent.type(field('Base monthly salary'), 'e+-x5')
    await userEvent.paste('1,000')

    expect(field('Base monthly salary')).toHaveValue('12500.55')
  })

  test('sends every field, changed or not, and shows a message in the list', async () => {
    const fetchMock = fakeFetch(jsonResponse(mona), jsonResponse({ ...mona, fullName: 'Mona Ali' }), pageOf([mona]))
    const { address } = renderApp(EDIT)
    await screen.findByRole('button', { name: 'Save changes' })

    await userEvent.clear(field('Full name'))
    await userEvent.type(field('Full name'), 'Mona Ali')
    await userEvent.selectOptions(status(), 'Inactive')
    await userEvent.click(button('Save changes'))

    expect(await screen.findByText('Mona Ali was updated.')).toBeInTheDocument()
    expect(address()).toBe(LIST)
    const [url, init] = fetchMock.mock.calls[1]
    const { id, ...details } = mona
    expect(url).toBe(`http://api.test/api/employees/${id}`)
    expect(init?.method).toBe('PUT')
    expect(JSON.parse(String(init?.body))).toEqual({ ...details, fullName: 'Mona Ali', status: 'Inactive' })
  })

  test('an unknown employee is explained with a link to the list', async () => {
    fakeFetch(problemResponse(404, { title: 'Not Found', detail: "Employee '0190-1' was not found." }))
    renderApp(EDIT)

    expect(await screen.findByRole('alert')).toHaveTextContent('Employee not found')
    expect(screen.getByRole('link', { name: 'Back to employees' })).toHaveAttribute('href', LIST)
    expect(within(screen.getByRole('main')).queryByRole('button')).not.toBeInTheDocument()
  })

  test('an employee deleted in the meantime is explained, and the input stays', async () => {
    fakeFetch(jsonResponse(mona), problemResponse(404, { title: 'Not Found' }))
    renderApp(EDIT)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Job title' }), ' II')

    await userEvent.click(button('Save changes'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Employee not found')
    expect(screen.getByRole('link', { name: 'Back to employees' })).toHaveAttribute('href', LIST)
    expect(field('Job title')).toHaveValue('Engineer II')
  })

  test('409 is shown at the email', async () => {
    const detail = 'An employee with this email already exists.'
    fakeFetch(jsonResponse(mona), problemResponse(409, { title: 'Conflict', detail }))
    renderApp(EDIT)

    await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(field('Email')).toHaveAccessibleDescription(detail))
  })

  test('400 is shown at the field and keeps the changes', async () => {
    fakeFetch(jsonResponse(mona), problemResponse(400, { errors: { department: ['Bad department.'] } }))
    renderApp(EDIT)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Job title' }), ' II')

    await userEvent.click(button('Save changes'))

    await waitFor(() => expect(department()).toHaveAccessibleDescription('Bad department.'))
    expect(department()).toHaveFocus()
    expect(field('Job title')).toHaveValue('Engineer II')
  })

  test.each([
    ['a server error', () => Promise.resolve(problemResponse(500, { title: 'Internal text' })), 'Reference for support: 00-abc-01'],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch')), 'Cannot reach the server'],
  ])('after %s the same changes can be saved again', async (_, fail, message) => {
    const fetchMock = fakeFetch(jsonResponse(mona))
    renderApp(EDIT)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Job title' }), ' II')
    fetchMock.mockImplementationOnce(fail)

    await userEvent.click(button('Save changes'))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByText(/Internal text|Failed to fetch/)).not.toBeInTheDocument()
    expect(field('Job title')).toHaveValue('Engineer II')

    fetchMock.mockResolvedValueOnce(jsonResponse(mona)).mockResolvedValueOnce(pageOf([mona]))
    await userEvent.click(button('Save changes'))

    expect(await screen.findByText('Mona Hassan was updated.')).toBeInTheDocument()
    expect(fetchMock.mock.calls[2][1]?.body).toBe(fetchMock.mock.calls[1][1]?.body)
  })

  test('cancel returns to the list without saving', async () => {
    const fetchMock = fakeFetch(jsonResponse(mona), pageOf([mona]))
    const { address } = renderApp(EDIT)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Job title' }), ' II')

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))
    await screen.findByRole('table')

    expect(address()).toBe(LIST)
    expect(fetchMock.mock.calls.map(([, init]) => init?.method)).toEqual(['GET', 'GET'])
  })

  test.each([
    ['a server error', () => Promise.resolve(problemResponse(500, {})), 'Something went wrong'],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch')), 'Cannot reach the server'],
  ])('loading can be retried after %s', async (_, fail, message) => {
    fakeFetch().mockImplementationOnce(fail).mockResolvedValueOnce(jsonResponse(mona))
    renderApp(EDIT)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('region', { name: 'Employee' })).toHaveFocus()

    expect(await screen.findByRole('textbox', { name: 'Full name' })).toHaveValue('Mona Hassan')
  })
})

test('the success message disappears when the list changes', async () => {
  fakeFetch(jsonResponse(mona), jsonResponse(mona), pageOf([mona]), pageOf([mona]))
  renderApp(EDIT)
  await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }))
  await screen.findByText('Mona Hassan was updated.')

  await userEvent.selectOptions(status(), 'Active')

  expect(screen.queryByText('Mona Hassan was updated.')).not.toBeInTheDocument()
})
