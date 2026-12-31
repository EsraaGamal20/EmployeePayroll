import { useEffect, useRef, type ComponentProps } from 'react'

/** Also matches unfinished text such as "12." and an empty field, so that the user can type and delete freely. */
const DECIMAL_PATTERN = /^\d*\.?\d*$/

interface DecimalInputProps extends Omit<ComponentProps<'input'>, 'ref' | 'type' | 'inputMode' | 'value' | 'onChange'> {
  value: string
  onChange: (value: string) => void
}

/**
 * A text input that refuses anything except digits and one decimal point, whether typed, pasted or dropped.
 * It is not type="number", which accepts "e", "+" and "-", hides invalid text and changes the amount on scroll.
 */
export function DecimalInput({ value, onChange, ...inputProps }: DecimalInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  // Refusing the text before it is inserted keeps the cursor and the selection in place.
  // React's own onBeforeInput is not the browser's event and does not report every paste.
  useEffect(() => {
    const input = inputRef.current
    input?.addEventListener('beforeinput', refuseInvalidText)
    return () => input?.removeEventListener('beforeinput', refuseInvalidText)
  }, [])

  function handleChange(text: string) {
    const newValue = text.trim()
    // Some input methods, such as phone keyboards, insert text that cannot be refused beforehand.
    if (DECIMAL_PATTERN.test(newValue)) {
      onChange(newValue)
    }
  }

  return (
    <input
      {...inputProps}
      ref={inputRef}
      type="text"
      inputMode="decimal"
      value={value}
      onChange={(event) => handleChange(event.target.value)}
    />
  )
}

function refuseInvalidText(event: InputEvent) {
  // Deleting inserts no text.
  if (!event.data) {
    return
  }

  const input = event.currentTarget as HTMLInputElement
  const before = input.value.slice(0, input.selectionStart ?? undefined)
  const after = input.value.slice(input.selectionEnd ?? undefined)
  // Amounts copied from a spreadsheet or document often have spaces around them. A single typed space is refused.
  const inserted = event.data.trim() || event.data
  if (!DECIMAL_PATTERN.test(before + inserted + after)) {
    event.preventDefault()
  }
}
