interface PaginationProps {
  /** Starts at 1. It can be past the last page, for example after the last item there was deleted. */
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (page <= 1 && totalPages <= 1) {
    return null
  }

  const previousPage = Math.max(1, Math.min(page - 1, totalPages))

  return (
    <nav className="pagination" aria-label="Pagination">
      <PageButton label="Previous" disabled={page <= 1} onClick={() => onPageChange(previousPage)} />
      <span aria-live="polite">
        Page {page} of {totalPages}
      </span>
      <PageButton label="Next" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} />
    </nav>
  )
}

interface PageButtonProps {
  label: string
  disabled: boolean
  onClick: () => void
}

// Uses aria-disabled because "disabled" would drop keyboard focus when the user reaches the first or last page.
function PageButton({ label, disabled, onClick }: PageButtonProps) {
  return (
    <button type="button" className="button" aria-disabled={disabled} onClick={disabled ? undefined : onClick}>
      {label}
    </button>
  )
}
