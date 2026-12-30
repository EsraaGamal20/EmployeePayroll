const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })

/** 12500.5 becomes "12,500.50". The API has no currency, so none is shown. */
export function formatMoney(amount: number): string {
  return moneyFormat.format(amount)
}

/**
 * "2024-02-29" becomes "Feb 29, 2024".
 * JavaScript reads such a date as midnight UTC, so it is also formatted in UTC. Local time could show the day before.
 */
export function formatDate(date: string): string {
  return dateFormat.format(new Date(date))
}

/** "2026-03" becomes "March 2026". In UTC for the same reason as `formatDate`. */
export function formatMonth(month: string): string {
  return monthFormat.format(new Date(month))
}
