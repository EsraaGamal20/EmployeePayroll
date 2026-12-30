/** Today in the user's time zone as yyyy-MM-dd. `toISOString` would give the UTC date, which can be a day off. */
export function getToday(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** This month in the user's time zone as yyyy-MM. */
export function getCurrentMonth(): string {
  return getToday().slice(0, 7)
}
