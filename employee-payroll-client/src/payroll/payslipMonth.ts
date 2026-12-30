/**
 * True for a real month as yyyy-MM, also a future one. Only the API decides which months have a payslip,
 * because its current month can differ from the browser's.
 */
export function isMonth(text: string | null): text is string {
  return text !== null && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(text)
}
