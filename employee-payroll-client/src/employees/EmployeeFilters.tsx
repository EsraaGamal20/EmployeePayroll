import { useState } from 'react'
import { DebouncedTextInput } from '../components/DebouncedTextInput.tsx'
import { FormField } from '../components/FormField.tsx'
import type { EmployeeFilterValues } from './employeeListParams.ts'
import { toStatus } from './employeeStatus.ts'

interface EmployeeFiltersProps {
  filters: EmployeeFilterValues
  /** Called with only the filters that changed, because `filters` can be older than the user's last change. */
  onChange: (changes: Partial<EmployeeFilterValues>) => void
  onClear: () => void
}

export function EmployeeFilters({ filters, onChange, onClear }: EmployeeFiltersProps) {
  // A new key replaces the text inputs, so clearing also discards text they have not reported yet.
  const [clearCount, setClearCount] = useState(0)

  function handleClear() {
    setClearCount(clearCount + 1)
    onClear()
  }

  return (
    <search className="filters" aria-label="Employees">
      <FormField label="Name">
        {(control) => (
          <DebouncedTextInput
            {...control}
            key={clearCount}
            type="search"
            value={filters.search}
            onChange={(search) => onChange({ search })}
          />
        )}
      </FormField>
      <FormField label="Department" hint="Enter the full department name.">
        {(control) => (
          <DebouncedTextInput
            {...control}
            key={clearCount}
            type="search"
            value={filters.department}
            onChange={(department) => onChange({ department })}
          />
        )}
      </FormField>
      <FormField label="Status">
        {(control) => (
          <select
            {...control}
            value={filters.status ?? ''}
            onChange={(event) => onChange({ status: toStatus(event.target.value) })}
          >
            <option value="">All</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        )}
      </FormField>
      <button type="button" className="button" onClick={handleClear}>
        Clear filters
      </button>
    </search>
  )
}
