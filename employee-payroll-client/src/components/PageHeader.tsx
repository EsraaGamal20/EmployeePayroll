import type { ReactNode } from 'react'

interface PageHeaderProps {
  title: string
  /** Links or buttons shown next to the title. */
  actions?: ReactNode
}

/** The page's heading, which is also the title of the browser tab. */
export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <div className="page-header">
      <title>{`${title} – Employee Payroll`}</title>
      <h1>{title}</h1>
      {actions}
    </div>
  )
}
