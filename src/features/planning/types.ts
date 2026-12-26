import type { CalendarEventCategory, ImportStatus, ImportType, ProductUnit } from '@/shared/enums'

export type PurchasePlanItem = {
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
}

export type PurchasePlan = {
  today: string
  hasSalesData: boolean
  items: PurchasePlanItem[]
  busyDays: Array<{ date: string; titles: string[]; upliftPercent: number }>
  menus: Array<{ productId: string; name: string; tomorrowUnits: number; weekUnits: number }>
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
