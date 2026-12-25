export type CalendarOccurrenceInput = {
  eventDate: string
  isRecurringMonthly: boolean
}

const DAY_MS = 24 * 60 * 60 * 1000

export function addDaysToDateKey(dateKey: string, days: number): string {
  const base = new Date(`${dateKey}T12:00:00Z`)
  return new Date(base.getTime() + days * DAY_MS).toISOString().slice(0, 10)
}

export function dateKeyToLocalDate(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function localDateToDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function shiftMonthKey(monthKey: string, offset: number): string {
  const [year, month] = monthKey.split('-').map(Number)
  return localDateToDateKey(new Date(year, month - 1 + offset, 1)).slice(0, 7)
}

export function getMonthGridRange(monthKey: string): { fromDate: string; toDate: string } {
  const [year, month] = monthKey.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0, 12)).toISOString().slice(0, 10)
  return {
    fromDate: addDaysToDateKey(`${monthKey}-01`, -6),
    toDate: addDaysToDateKey(lastDay, 6)
  }
}

export function occursOnDate(event: CalendarOccurrenceInput, dateKey: string): boolean {
  if (event.eventDate === dateKey) return true
  return (
    event.isRecurringMonthly &&
    event.eventDate < dateKey &&
    event.eventDate.slice(8, 10) === dateKey.slice(8, 10)
  )
}

export function combineImpactBps(events: ReadonlyArray<{ impactWeightBps: number }>): number {
  const multiplier = events.reduce((total, event) => total * (event.impactWeightBps / 10000), 1)
  return Math.round(Math.max(0.5, Math.min(3, multiplier)) * 10000)
}
