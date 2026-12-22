import 'server-only'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { ForecastHorizonType, ForecastMethod } from '@/shared/enums'

export type ForecastProductInput = {
  id: string
  name: string
  stockQty: number
  minStockThreshold: number
  maxStockThreshold: number | null
}

export type ForecastRollupInput = {
  businessDate: string
  productId: string
  unitsSold: number
}

export type ForecastCalendarInput = {
  eventDate: string
  title: string
  eventCategory: string
  impactWeightBps: number
  isRecurringMonthly: boolean
}

export type ComputedForecastRow = {
  productId: string
  productName: string
  targetDate: string
  horizonType: ForecastHorizonType
  predictedUnits: number
  lowerBoundUnits: number
  upperBoundUnits: number
  stockoutRiskScore: number
  overstockRiskScore: number
  calendarFactors: Array<{ title: string; eventCategory: string; impactWeightBps: number }>
  method: ForecastMethod
}

export const INDONESIAN_STARTER_CALENDAR: ReadonlyArray<{
  monthDay: string
  title: string
  eventCategory: 'payday' | 'national_holiday'
  impactWeightBps: number
  isRecurringMonthly: boolean
}> = [
  {
    monthDay: '01',
    title: 'Tanggal Gajian Awal Bulan',
    eventCategory: 'payday',
    impactWeightBps: 12500,
    isRecurringMonthly: true
  },
  {
    monthDay: '25',
    title: 'Tanggal Gajian Akhir Bulan',
    eventCategory: 'payday',
    impactWeightBps: 12500,
    isRecurringMonthly: true
  },
  {
    monthDay: '01-01',
    title: 'Tahun Baru Masehi',
    eventCategory: 'national_holiday',
    impactWeightBps: 13000,
    isRecurringMonthly: false
  },
  {
    monthDay: '08-17',
    title: 'Hari Kemerdekaan RI',
    eventCategory: 'national_holiday',
    impactWeightBps: 13500,
    isRecurringMonthly: false
  },
  {
    monthDay: '12-25',
    title: 'Hari Raya Natal',
    eventCategory: 'national_holiday',
    impactWeightBps: 13000,
    isRecurringMonthly: false
  }
]

export function addDaysToBusinessDate(baseDateStr: string, daysToAdd: number): string {
  const base = new Date(`${baseDateStr}T12:00:00Z`)
  const shifted = new Date(base.getTime() + daysToAdd * 24 * 60 * 60 * 1000)
  return shifted.toISOString().slice(0, 10)
}

function isWeekendDate(dateStr: string): boolean {
  const day = new Date(`${dateStr}T12:00:00Z`).getUTCDay()
  return day === 0 || day === 6
}

function computeProductBaseline(
  rows: ForecastRollupInput[],
  recentCutoffDate: string
): { avg: number; stdDev: number } {
  if (rows.length === 0) {
    return { avg: 0, stdDev: 0 }
  }
  let weightedSum = 0
  let totalWeight = 0
  for (const row of rows) {
    const w = row.businessDate >= recentCutoffDate ? 1.5 : 1
    weightedSum += row.unitsSold * w
    totalWeight += w
  }
  const avg = totalWeight > 0 ? weightedSum / totalWeight : 0
  let varianceSum = 0
  for (const row of rows) {
    varianceSum += (row.unitsSold - avg) ** 2
  }
  const stdDev = rows.length > 1 ? Math.sqrt(varianceSum / rows.length) : avg * 0.2
  return { avg, stdDev }
}

function clampRisk(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)))
}

export function computeDeterministicForecasts(params: {
  products: ForecastProductInput[]
  rollups: ForecastRollupInput[]
  calendarEvents: ForecastCalendarInput[]
  horizonDays: number
  horizonType: ForecastHorizonType
  timezone: string
  now: Date
}): ComputedForecastRow[] {
  const todayStr = formatBusinessDate(params.now, params.timezone)
  const recentCutoffDate = addDaysToBusinessDate(todayStr, -7)
  const rollupsByProduct = new Map<string, ForecastRollupInput[]>()
  for (const r of params.rollups) {
    const list = rollupsByProduct.get(r.productId) ?? []
    list.push(r)
    rollupsByProduct.set(r.productId, list)
  }

  const method: ForecastMethod =
    params.calendarEvents.length > 0 ? 'weighted_calendar_ts' : 'seasonal_baseline'
  const out: ComputedForecastRow[] = []

  for (const prod of params.products) {
    const { avg, stdDev } = computeProductBaseline(
      rollupsByProduct.get(prod.id) ?? [],
      recentCutoffDate
    )
    let cumulativeUnits = 0

    for (let offset = 1; offset <= params.horizonDays; offset += 1) {
      const targetDate = addDaysToBusinessDate(todayStr, offset)
      const targetDayOfMonth = targetDate.slice(8, 10)
      const matchedEvents = params.calendarEvents.filter(
        (ev) =>
          ev.eventDate === targetDate ||
          (ev.isRecurringMonthly && ev.eventDate.slice(8, 10) === targetDayOfMonth)
      )

      let multiplier = 1
      for (const ev of matchedEvents) {
        multiplier *= ev.impactWeightBps / 10000
      }
      if (isWeekendDate(targetDate) && matchedEvents.length === 0) {
        multiplier *= 1.15
      }
      multiplier = Math.max(0.5, Math.min(3, multiplier))

      const predicted = Math.max(0, Math.round(avg * multiplier))
      const spread = Math.max(1, Math.round(stdDev * multiplier))
      const lower = Math.max(0, predicted - spread)
      const upper = predicted + spread
      cumulativeUnits += predicted

      const stockAfterHorizon = prod.stockQty - cumulativeUnits
      const stockoutRiskScore =
        stockAfterHorizon <= 0
          ? 95
          : stockAfterHorizon <= prod.minStockThreshold
            ? clampRisk(
                60 +
                  ((prod.minStockThreshold - stockAfterHorizon + 1) /
                    Math.max(1, prod.minStockThreshold)) *
                    30
              )
            : clampRisk((cumulativeUnits / Math.max(1, prod.stockQty)) * 40)

      const overstockRiskScore =
        prod.maxStockThreshold !== null && prod.stockQty > prod.maxStockThreshold && predicted <= 1
          ? clampRisk(
              65 +
                Math.min(
                  35,
                  ((prod.stockQty - prod.maxStockThreshold) / Math.max(1, prod.maxStockThreshold)) *
                    35
                )
            )
          : 0

      out.push({
        productId: prod.id,
        productName: prod.name,
        targetDate,
        horizonType: params.horizonType,
        predictedUnits: predicted,
        lowerBoundUnits: lower,
        upperBoundUnits: upper,
        stockoutRiskScore,
        overstockRiskScore,
        calendarFactors: matchedEvents.map((ev) => ({
          title: ev.title,
          eventCategory: ev.eventCategory,
          impactWeightBps: ev.impactWeightBps
        })),
        method
      })
    }
  }

  return out
}
