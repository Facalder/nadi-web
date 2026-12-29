import type { ProductItemType } from '@/shared/enums'

export type SalesInsight = {
  range: { from: string; to: string; today: string }
  daily: Array<{ date: string; revenueIdr: number; units: number }>
  comparison: {
    days: number
    currentIdr: number
    previousIdr: number
    currentUnits: number
    previousUnits: number
  }
  topMenus: Array<{
    productId: string
    name: string
    units: number
    revenueIdr: number
    grossProfitIdr: number | null
  }>
  hourly: Array<{ weekday: number; hour: number; transactions: number }>
  activeDays: number[]
  categories: string[]
  selectedMenu: { productId: string; name: string } | null
  lastSevenDaysRevenueIdr: number
  hasAnySales: boolean
}

export type SalesInsightParams = {
  days?: number
  from?: string
  to?: string
  category?: string
  productId?: string
}

export type TodaySummary = {
  businessDate: string
  revenueIdr: number | null
  transactionCount: number | null
  hasOpenShift: boolean | null
  pendingApprovalCount: number | null
  lowStockCount: number | null
  hasBeenScanned?: boolean | null
  hasRunningScan?: boolean | null
}

export type OverviewLowStockProduct = {
  id: string
  name: string
  itemType?: ProductItemType
  availableQty: number
  minStockThreshold: number
  unit: string
}

export type OverviewInsight = {
  id: string
  runId: string
  title: string
  summaryText: string
  severity: 'info' | 'warning' | 'critical'
  healthStatus: 'healthy' | 'attention' | 'critical'
  createdAt: string
}

export type OverviewProposal = {
  id: string
  title: string
  actionType: string
  estimatedImpactIdr: number
  status: string
}

export type OverviewExecutedProposal = {
  id: string
  title: string
  decidedBy: string | null
  executedAt: string | null
}

export type OverviewPurchasePlan = {
  hasSalesData: boolean
  items: Array<{ productId: string; name: string; orderByDate: string }>
  menus: Array<{ productId: string; name: string; tomorrowUnits: number }>
}
