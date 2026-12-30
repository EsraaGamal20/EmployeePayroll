import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react'

interface ComboboxProps extends Omit<ComponentProps<'input'>, 'id' | 'value' | 'onChange'> {
  id: string
  /** The text in the input. It can be any text, not only one of the options. */
  value: string
  onChange: (value: string) => void
  options: string[]
  /** Names the list for screen readers, such as "Departments". */
  listLabel: string
  /** Shown in place of the options if none contains the text. */
  emptyMessage: string
}

/** A text input with a list of the options that contain the typed text. The focus always stays in the input. */
export function Combobox({ id, value, onChange, options, listLabel, emptyMessage, ...inputProps }: ComboboxProps) {
  const [isOpen, setIsOpen] = useState(false)
  // Until the user types, all options are shown. Otherwise a filled field would only offer its own value.
  const [isFiltering, setIsFiltering] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number>()
  const activeOptionRef = useRef<HTMLLIElement>(null)

  const searchText = isFiltering ? value.trim().toLowerCase() : ''
  const matches = options.filter((option) => option.toLowerCase().includes(searchText))
  const activeOption = isOpen && activeIndex !== undefined ? matches[activeIndex] : undefined
  const listId = `${id}-list`
  const optionId = (index: number) => `${id}-option-${index}`

  useEffect(() => {
    activeOptionRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeOption])

  function open() {
    if (!isOpen) {
      setIsOpen(true)
      setIsFiltering(false)
      setActiveIndex(undefined)
    }
  }

  function select(option: string) {
    onChange(option)
    setIsOpen(false)
  }

  function handleKeyDown(event: KeyboardEvent) {
    // These keys also belong to input methods, such as those for Chinese, while they compose a word.
    if (event.nativeEvent.isComposing) {
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      open()
      // An opening list shows every option.
      moveActive(event.key === 'ArrowDown' ? 1 : -1, isOpen ? matches.length : options.length)
    } else if (event.key === 'Enter' && activeOption !== undefined) {
      // Without an active option, Enter submits the form as in any other field.
      event.preventDefault()
      select(activeOption)
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      setIsOpen(false)
    }
  }

  function moveActive(step: 1 | -1, count: number) {
    if (count === 0) {
      return
    }
    const start = isOpen ? activeIndex : undefined
    if (start === undefined) {
      setActiveIndex(step === 1 ? 0 : count - 1)
    } else {
      setActiveIndex((start + step + count) % count)
    }
  }

  return (
    <div className="combobox">
      <input
        {...inputProps}
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={activeOption !== undefined && activeIndex !== undefined ? optionId(activeIndex) : undefined}
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setIsOpen(true)
          setIsFiltering(true)
          setActiveIndex(undefined)
        }}
        onClick={open}
        onBlur={() => setIsOpen(false)}
        onKeyDown={handleKeyDown}
      />
      {/* Without preventDefault, a click in the list would take the focus from the input and close the list first. */}
      <div className={isOpen ? 'combobox-popup' : undefined} onMouseDown={(event) => event.preventDefault()}>
        {isOpen && (
          <ul id={listId} role="listbox" aria-label={listLabel}>
            {matches.map((option, index) => (
              <li
                key={option}
                id={optionId(index)}
                ref={index === activeIndex ? activeOptionRef : undefined}
                role="option"
                aria-selected={option === value}
                className={index === activeIndex ? 'active' : undefined}
                onClick={() => select(option)}
              >
                {option}
              </li>
            ))}
          </ul>
        )}
        {/* Always on the page, because screen readers only announce changes inside a status that was already there. */}
        <p role="status">{isOpen && matches.length === 0 && emptyMessage}</p>
      </div>
    </div>
  )
}
