import { useEffect, useEffectEvent, useState, type ComponentProps } from 'react'

const DELAY_MS = 300

interface DebouncedTextInputProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange'> {
  value: string
  /** Called with the trimmed text once the user stops typing. */
  onChange: (value: string) => void
}

/** A text input that waits for a pause in typing before it reports a change. */
export function DebouncedTextInput({ value, onChange, ...inputProps }: DebouncedTextInputProps) {
  const [text, setText] = useState(value)
  const [previousValue, setPreviousValue] = useState(value)
  const [reportedValue, setReportedValue] = useState(value)

  // Show a value that was changed elsewhere, such as by the Back button. A value this input reported itself
  // is ignored, because the user may have typed more since then.
  if (value !== previousValue) {
    setPreviousValue(value)
    if (value !== reportedValue) {
      setReportedValue(value)
      setText(value)
    }
  }

  const report = useEffectEvent((newValue: string) => {
    setReportedValue(newValue)
    onChange(newValue)
  })

  useEffect(() => {
    const newValue = text.trim()
    if (newValue === value) {
      return
    }

    const timer = setTimeout(() => report(newValue), DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, value])

  return <input {...inputProps} value={text} onChange={(event) => setText(event.target.value)} />
}
