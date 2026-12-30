import { useState } from 'react'
import { DebouncedTextInput } from '../components/DebouncedTextInput.tsx'
import { FormField } from '../components/FormField.tsx'
import { isMonth } from './payslipMonth.ts'

// A month input reports 0202-03 while the user is still typing 2024, so earlier years count as unfinished.
const FIRST_YEAR = '1000'

interface MonthFieldProps {
  /** yyyy-MM */
  month: string
  /** Called with a valid month once the user stops changing it. */
  onChange: (month: string) => void
}

export function MonthField({ month, onChange }: MonthFieldProps) {
  const [isInvalid, setIsInvalid] = useState(false)
  const [previousMonth, setPreviousMonth] = useState(month)

  // The input shows the new month, for example after Back, so an error about the old text is outdated.
  if (month !== previousMonth) {
    setPreviousMonth(month)
    setIsInvalid(false)
  }

  function handleChange(text: string) {
    if (isMonth(text) && text >= FIRST_YEAR) {
      onChange(text)
    } else {
      setIsInvalid(true)
    }
  }

  return (
    <div className="month-field">
      <FormField
        label="Month"
        error={isInvalid ? 'Enter a month as YYYY-MM, such as 2026-03.' : undefined}
        announceError
      >
        {(control) => (
          // Some browsers show type="month" as a plain text field. The placeholder is only visible there.
          // The maximum only keeps the year at four digits. Future months are allowed, see isMonth.
          <DebouncedTextInput
            {...control}
            type="month"
            placeholder="YYYY-MM"
            max="9999-12"
            value={month}
            onInput={() => setIsInvalid(false)}
            onChange={handleChange}
          />
        )}
      </FormField>
    </div>
  )
}
