import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test } from 'vitest'
import { DecimalInput } from './DecimalInput.tsx'

function Form({ initialValue }: { initialValue: string }) {
  const [value, setValue] = useState(initialValue)
  return <DecimalInput aria-label="Amount" value={value} onChange={setValue} />
}

function renderInput(initialValue = '') {
  render(<Form initialValue={initialValue} />)
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Amount' })
}

async function pasteInto(input: HTMLInputElement, text: string) {
  await userEvent.click(input)
  await userEvent.paste(text)
}

describe('typing', () => {
  test.each(['15000', '15000.50', '0.5', '.5', '12.'])('accepts %s', async (text) => {
    const input = renderInput()

    await userEvent.type(input, text)

    expect(input).toHaveValue(text)
  })

  test.each([
    ['letters', 'a1b2c', '12'],
    ['an exponent', '1e5', '15'],
    ['signs', '+1-2', '12'],
    ['commas and spaces', '12,5 00', '12500'],
    ['a second decimal point', '1.2.3', '1.23'],
    ['symbols and Arabic digits', '$1٣2', '12'],
  ])('leaves out %s', async (_, typed, expected) => {
    const input = renderInput()

    await userEvent.type(input, typed)

    expect(input).toHaveValue(expected)
  })

  test('a refused character keeps the cursor and the selected text', async () => {
    const input = renderInput('15000')

    await userEvent.type(input, 'x', { initialSelectionStart: 1, initialSelectionEnd: 3 })

    expect(input).toHaveValue('15000')
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3])
  })

  test('a selected decimal point can be replaced by another', async () => {
    const input = renderInput('12.5')

    await userEvent.type(input, '.', { initialSelectionStart: 2, initialSelectionEnd: 3 })

    expect(input).toHaveValue('12.5')
    expect(input.selectionStart).toBe(3)
  })

  test('Backspace, Delete and the arrow keys work', async () => {
    const input = renderInput()

    await userEvent.type(input, '12345{Backspace}{ArrowLeft}{ArrowLeft}{Delete}9')

    expect(input).toHaveValue('1294')
  })

  test('the field can be cleared', async () => {
    const input = renderInput('12.5')

    await userEvent.clear(input)

    expect(input).toHaveValue('')
  })
})

describe('pasting', () => {
  test.each([
    ['15000.50', '15000.50'],
    [' 15000.50 ', '15000.50'],
  ])('accepts "%s"', async (text, expected) => {
    const input = renderInput()

    await pasteInto(input, text)

    expect(input).toHaveValue(expected)
  })

  test.each(['abc', '12abc', '-5', '+5', '1e5', '12,500', '12 500', '1.2.3', ' '])(
    'refuses "%s" as a whole and keeps the amount',
    async (text) => {
      const input = renderInput('700')

      await pasteInto(input, text)

      expect(input).toHaveValue('700')
    },
  )

  test('refuses a second decimal point', async () => {
    const input = renderInput('12.5')

    await pasteInto(input, '.75')

    expect(input).toHaveValue('12.5')
  })
})

test('invalid text that arrives without a warning, as from some phone keyboards, is undone', () => {
  const input = renderInput('700')

  fireEvent.change(input, { target: { value: '700a' } })

  expect(input).toHaveValue('700')
})
