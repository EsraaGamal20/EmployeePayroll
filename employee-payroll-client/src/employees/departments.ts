/**
 * The departments to suggest, sorted. Names that differ only in case count as one, with the first spelling.
 *
 * @param current The department the employee already has. It is always suggested, spelled as it is stored.
 */
export function toDepartmentOptions(current: string, departments: string[]): string[] {
  const options = new Map<string, string>()
  for (const department of [current, ...departments]) {
    const key = department.toLowerCase()
    if (department !== '' && !options.has(key)) {
      options.set(key, department)
    }
  }
  return [...options.values()].sort((a, b) => a.localeCompare(b))
}
