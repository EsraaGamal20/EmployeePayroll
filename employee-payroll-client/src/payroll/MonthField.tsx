import { useState } from 'react'
import { DebouncedTextInput } from '../components/DebouncedTextInput.tsx'
import { FormField } from '../components/FormField.tsx'
import { getCurrentMonth } from '../utils/dates.ts'
import { isMonth } from './payslipMonth.ts'

// A month input reports 0202-03 while the user is still typing 2024, so earlier years count as unfinished.
const FIRST_YEAR = '1000'

interface MonthFieldProps {
  /** yyyy-MM */
  month: string
  /** Called with a valid month that is not in the future, once the user stops changing it. */
  onChange: (month: string) => void
}

export function MonthField({ month, onChange }: MonthFieldProps) {
  const [error, setError] = useState<string>()
  const [previousMonth, setPreviousMonth] = useState(month)

  // The input shows the new month, for example after Back, so an error about the old text is outdated.
  if (month !== previousMonth) {
    setPreviousMonth(month)
    setError(undefined)
  }

  function handleChange(text: string) {
    if (!isMonth(text) || text < FIRST_YEAR) {
      setError('Enter a month as YYYY-MM, such as 2026-03.')
    } else if (text > getCurrentMonth()) {
      // The calendar disables these months, but they can still be typed.
      setError('Choose the current month or an earlier one.')
    } else {
      onChange(text)
    }
  }

  return (
    <div className="month-field">
      <FormField label="Month" error={error} announceError>
        {(control) => (
          // Some browsers show type="month" as a plain text field. The placeholder is only visible there.
          <DebouncedTextInput
            {...control}
            type="month"
            placeholder="YYYY-MM"
            max={getCurrentMonth()}
            value={month}
            onInput={() => setError(undefined)}
            onChange={handleChange}
          />
        )}
      </FormField>
    </div>
  )
}
