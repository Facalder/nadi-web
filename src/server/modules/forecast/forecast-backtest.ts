import 'server-only'
import { addDaysToDateKey, eventsOnDate } from '@/shared/calendar-dates'
import {
  dayMultiplier,
  learnDayOfWeekIndices,
  type ForecastCalendarInput,
  type ForecastRollupInput
} from './forecast-engine'
import type { ForecastBacktestDto } from './forecast.types'

export function runForecastBacktest(params: {
  rollups: readonly ForecastRollupInput[]
  calendarEvents: readonly ForecastCalendarInput[]
  todayStr: string
  windowDays?: number
}): ForecastBacktestDto | null {
  const windowDays = params.windowDays ?? 14
  const dailyTotals = new Map<string, number>()
  for (const row of params.rollups) {
    dailyTotals.set(row.businessDate, (dailyTotals.get(row.businessDate) ?? 0) + row.unitsSold)
  }
  const allDates = [...dailyTotals.keys()].sort((a, b) => a.localeCompare(b))
  if (allDates.length < 14) return null

  const points: ForecastBacktestDto['points'] = []
  let totalActual = 0
  let modelAbsError = 0
  let naiveAbsError = 0

  for (let offset = windowDays; offset >= 1; offset -= 1) {
    const targetDate = addDaysToDateKey(params.todayStr, -offset)
    const actual = dailyTotals.get(targetDate)
    if (actual === undefined) continue
    const lastWeekDate = addDaysToDateKey(targetDate, -7)
    const naivePred = dailyTotals.get(lastWeekDate)
    if (naivePred === undefined) continue

    const history = params.rollups.filter((row) => row.businessDate < targetDate)
    const histDaily = [...dailyTotals.entries()]
      .filter(([date]) => date < targetDate)
      .sort(([a], [b]) => (a < b ? -1 : 1))
    if (histDaily.length < 7) continue

    const recentCut = addDaysToDateKey(targetDate, -7)
    let wSum = 0
    let wTotal = 0
    for (const [date, units] of histDaily) {
      const w = date >= recentCut ? 1.5 : 1
      wSum += units * w
      wTotal += w
    }
    const baseAvg = wTotal > 0 ? wSum / wTotal : 0
    const dowIndices = learnDayOfWeekIndices(history)
    const matchedEvents = eventsOnDate([...params.calendarEvents], targetDate)
    const modelPred = Math.max(
      0,
      Math.round(baseAvg * dayMultiplier(targetDate, matchedEvents, dowIndices))
    )

    points.push({ date: targetDate, actualUnits: actual, predictedUnits: modelPred })
    totalActual += actual
    modelAbsError += Math.abs(actual - modelPred)
    naiveAbsError += Math.abs(actual - naivePred)
  }

  const evaluatedDays = points.length
  if (evaluatedDays < 3) return null
  const modelMae = Math.round((modelAbsError / evaluatedDays) * 10) / 10
  const naiveMae = Math.round((naiveAbsError / evaluatedDays) * 10) / 10
  const denom = Math.max(1, totalActual)
  const modelWmape = Math.round((modelAbsError / denom) * 1000) / 10
  const naiveWmape = Math.round((naiveAbsError / denom) * 1000) / 10

  return {
    evaluatedDays,
    modelMae,
    naiveMae,
    modelWmape,
    naiveWmape,
    beatsNaive: modelMae <= naiveMae,
    points
  }
}
