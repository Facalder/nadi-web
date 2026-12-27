import 'server-only'
import type {
  CalendarEventCategory,
  ForecastHorizonType,
  ForecastMethod,
  ProductUnit
} from '@/shared/enums'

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

export type PurchasePlanItemDto = {
  productId: string
  name: string
  unit: ProductUnit
  stockQty: number
  runOutDate: string | null
  orderByDate: string
  suggestedQty: number
  openOrderQty: number
  leadTimeDays: number
  supplierId: string | null
  supplierName: string | null
  unitCostIdr: number | null
  dailyDemand: number
  salesDays: number
}

export type BusyDayDto = { date: string; titles: string[]; upliftPercent: number }

export type MenuOutlookDto = {
  productId: string
  name: string
  tomorrowUnits: number
  weekUnits: number
}

export type ForecastBacktestDto = {
  evaluatedDays: number
  modelMae: number
  naiveMae: number
  modelWmape: number
  naiveWmape: number
  beatsNaive: boolean
  points: Array<{ date: string; actualUnits: number; predictedUnits: number }>
}

export type PurchasePlanDto = {
  today: string
  hasSalesData: boolean
  items: PurchasePlanItemDto[]
  busyDays: BusyDayDto[]
  menus: MenuOutlookDto[]
  backtest?: ForecastBacktestDto | null
}
