import { addDaysToDateKey } from './calendar-dates'
import { daysInRange } from './insight-filters'

export type Granularity = 'day' | 'week' | 'month'
export type HourFilter = 'all' | 'weekday' | 'weekend'
export type HourSeries = { days: number; hours: Array<{ hour: number; transactions: number }> }

export const PERIOD_NOUNS: Record<Granularity, string> = {
  day: 'hari',
  week: 'minggu',
  month: 'bulan'
}

const dayLabel = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC'
})
const monthLabel = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC'
})

const asDate = (dateKey: string) => new Date(`${dateKey}T12:00:00Z`)

export function formatDayKey(dateKey: string): string {
  return dayLabel.format(asDate(dateKey))
}

export function formatPeriodRange(from: string, to: string): string {
  return from === to ? formatDayKey(from) : `${formatDayKey(from)} sampai ${formatDayKey(to)}`
}

export function granularityFor(length: number): Granularity {
  if (length <= 31) return 'day'
  return length <= 92 ? 'week' : 'month'
}

export type Bucket<K extends string> = { date: string; end: string; label: string } & Record<
  K,
  number
>

export function bucketRows<K extends string>(
  rows: ReadonlyArray<{ date: string } & Record<K, number>>,
  granularity: Granularity,
  keys: readonly K[]
): Array<Bucket<K>> {
  const buckets = new Map<string, Bucket<K>>()
  const start = rows[0]?.date ?? ''
  for (const row of rows) {
    let key = row.date
    if (granularity === 'week') {
      key = addDaysToDateKey(start, Math.floor((daysInRange(start, row.date) - 1) / 7) * 7)
    }
    if (granularity === 'month') key = row.date.slice(0, 7)
    const found = buckets.get(key)
    const bucket: Bucket<K> =
      found ??
      ({
        date: row.date,
        end: row.date,
        label: (granularity === 'month' ? monthLabel : dayLabel).format(asDate(row.date)),
        ...Object.fromEntries(keys.map((name) => [name, 0]))
      } as Bucket<K>)
    const totals = bucket as Record<K, number>
    for (const name of keys) totals[name] += row[name]
    bucket.end = row.date
    buckets.set(key, bucket)
  }
  return [...buckets.values()]
}

export function axisScale(max: number, unit: string): { divisor: number; unit: string } {
  if (unit !== 'rupiah') return { divisor: 1, unit }
  if (max >= 1_000_000_000) return { divisor: 1_000_000_000, unit: 'miliar rupiah' }
  if (max >= 1_000_000) return { divisor: 1_000_000, unit: 'juta rupiah' }
  if (max >= 1000) return { divisor: 1000, unit: 'ribu rupiah' }
  return { divisor: 1, unit }
}

export function trendSentence({
  current,
  previous,
  includesToday
}: {
  current: number
  previous: number
  includesToday: boolean
}): string | null {
  if (current <= 0 || previous <= 0) return null
  const percent = Math.round(((current - previous) / previous) * 100)
  const change =
    Math.abs(percent) < 3
      ? 'Setara dengan periode sebelumnya'
      : `${percent > 0 ? 'Naik' : 'Turun'} ${Math.abs(percent)}% dari periode sebelumnya`
  return includesToday ? `${change}, tanpa menghitung hari ini` : change
}

export function hourSeries(
  cells: ReadonlyArray<{ weekday: number; hour: number; transactions: number }>,
  activeDays: readonly number[],
  filter: HourFilter
): HourSeries {
  const matches = (weekday: number) =>
    filter === 'all' || (filter === 'weekend') === (weekday === 0 || weekday === 6)
  const totals = new Map<number, number>()
  for (const cell of cells) {
    if (!matches(cell.weekday)) continue
    totals.set(cell.hour, (totals.get(cell.hour) ?? 0) + cell.transactions)
  }
  return {
    days: activeDays.reduce((sum, count, weekday) => sum + (matches(weekday) ? count : 0), 0),
    hours: [...totals.entries()]
      .sort(([a], [b]) => a - b)
      .map(([hour, transactions]) => ({ hour, transactions }))
  }
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}.00`
}

export function busiestHoursSentence({ days, hours }: HourSeries): string | null {
  const total = hours.reduce((sum, row) => sum + row.transactions, 0)
  if (total < 20 || days < 3) return null
  const byHour = new Map(hours.map((row) => [row.hour, row.transactions]))
  let best = { hour: hours[0].hour, transactions: 0 }
  for (const { hour } of hours) {
    const transactions = (byHour.get(hour) ?? 0) + (byHour.get(hour + 1) ?? 0)
    if (transactions > best.transactions) best = { hour, transactions }
  }
  return `Paling ramai pukul ${formatHour(best.hour)} sampai ${formatHour(best.hour + 2)}`
}

export function flowSentence(
  rows: ReadonlyArray<{ inflowIdr: number; outflowIdr: number }>,
  granularity: Granularity
): string | null {
  if (!rows.some((row) => row.inflowIdr > 0 || row.outflowIdr > 0)) return null
  const noun = PERIOD_NOUNS[granularity]
  const negative = rows.filter((row) => row.outflowIdr > row.inflowIdr).length
  return negative
    ? `Uang keluar lebih besar dari yang masuk pada ${negative} ${noun}`
    : `Tidak ada ${noun} dengan uang keluar lebih besar dari yang masuk`
}

export function shareSentence(
  parts: ReadonlyArray<{ label: string; value: number }>,
  subject: string
): string | null {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  if (parts.length < 2 || total <= 0) return null
  const top = parts.reduce((best, part) => (part.value > best.value ? part : best))
  return `${top.label}: ${Math.round((top.value / total) * 100)}% ${subject}`
}
