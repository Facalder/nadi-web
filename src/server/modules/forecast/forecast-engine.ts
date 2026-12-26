import 'server-only'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { addDaysToDateKey, combineImpactBps, eventsOnDate } from '@/shared/calendar-dates'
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
  workspaceId?: string | null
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

export function dayMultiplier(
  dateKey: string,
  events: ReadonlyArray<{ impactWeightBps: number }>
): number {
  const day = new Date(`${dateKey}T12:00:00Z`).getUTCDay()
  const weekend = day === 0 || day === 6 ? 1.15 : 1
  return weekend * (combineImpactBps(events) / 10000)
}

function groupDailySales(
  rollups: readonly ForecastRollupInput[]
): Map<string, ForecastRollupInput[]> {
  const activeDays = [...new Set(rollups.map((row) => row.businessDate))].sort()
  const sales = new Map<string, Map<string, number>>()
  for (const row of rollups) {
    const days = sales.get(row.productId) ?? new Map<string, number>()
    days.set(row.businessDate, (days.get(row.businessDate) ?? 0) + row.unitsSold)
    sales.set(row.productId, days)
  }
  return new Map(
    [...sales].map(([productId, days]) => {
      const firstSale = [...days.keys()].sort()[0]
      const series = activeDays
        .filter((day) => day >= firstSale)
        .map((day) => ({ businessDate: day, productId, unitsSold: days.get(day) ?? 0 }))
      return [productId, series]
    })
  )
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
  const recentCutoffDate = addDaysToDateKey(todayStr, -7)
  const rollupsByProduct = groupDailySales(params.rollups)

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
      const targetDate = addDaysToDateKey(todayStr, offset)
      const matchedEvents = eventsOnDate(params.calendarEvents, targetDate)
      const multiplier = dayMultiplier(targetDate, matchedEvents)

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
