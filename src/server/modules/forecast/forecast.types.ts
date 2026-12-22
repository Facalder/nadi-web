import 'server-only'
import type { CalendarEventCategory, ForecastHorizonType, ForecastMethod } from '@/shared/enums'

export type CalendarEventDto = {
  id: string
  workspaceId: string | null
  eventDate: string
  title: string
  eventCategory: CalendarEventCategory
  impactWeightBps: number
  isRecurringMonthly: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type CreateCalendarEventInput = {
  eventDate: string
  title: string
  eventCategory: CalendarEventCategory
  impactWeightBps?: number
  isRecurringMonthly?: boolean
  notes?: string | null
}

export type UpdateCalendarEventInput = Partial<CreateCalendarEventInput>

export type ListCalendarQuery = {
  cursor?: string
  limit?: number
  fromDate?: string
  toDate?: string
}

export type DemandForecastDto = {
  id: string
  workspaceId: string
  forecastBatchId: string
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
  createdAt: string
}

export type GenerateForecastInput = {
  horizonDays?: number
  horizonType?: ForecastHorizonType
}

export type GenerateForecastResultDto = {
  forecastBatchId: string
  generatedCount: number
  highStockoutRiskCount: number
  items: DemandForecastDto[]
}

export type ListForecastsQuery = {
  cursor?: string
  limit?: number
  fromDate?: string
  toDate?: string
  minStockoutRisk?: number
}

export type DailyRollupSummaryDto = {
  businessDate: string
  productId: string
  productName: string
  unitsSold: number
  grossRevenueIdr: number
  netRevenueIdr: number
  cogsIdr: number
  txCount: number
}
