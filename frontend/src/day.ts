/** The device's own date as yyyy-mm-dd. */
export function today(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Days since 1970 for a yyyy-mm-dd date, so that dates can be subtracted. */
export const dayNumber = (iso: string) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5)
export const addDays = (iso: string, n: number) => new Date((dayNumber(iso) + n) * 864e5).toISOString().slice(0, 10)
