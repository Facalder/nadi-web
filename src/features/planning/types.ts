import type {
  CalendarEventCategory,
  ForecastHorizonType,
  ImportStatus,
  ImportType
} from '@/shared/enums'

export type ForecastItem = {
  id: string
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
}

export type CalendarEventItem = {
  id: string
  workspaceId: string | null
  eventDate: string
  title: string
  eventCategory: CalendarEventCategory
  impactWeightBps: number
  isRecurringMonthly: boolean
  notes: string | null
}

export type CalendarEventPayload = {
  eventDate: string
  title: string
  eventCategory: CalendarEventCategory
  impactWeightBps: number
  isRecurringMonthly: boolean
  notes?: string | null
}

export type ImportItem = {
  id: string
  importType: ImportType
  originalFilename: string
  fileSizeBytes: number
  status: ImportStatus
  totalRows: number
  importedRows: number
  failedRows: number
  errors: Array<{ row: number; message: string }>
  createdAt: string
}
