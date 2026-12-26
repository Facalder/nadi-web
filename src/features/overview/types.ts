export type RollupEntry = {
  businessDate: string
  unitsSold: number
  netRevenueIdr: number
}

export type TodaySummary = {
  businessDate: string
  revenueIdr: number | null
  transactionCount: number | null
  hasOpenShift: boolean | null
  pendingApprovalCount: number | null
  lowStockCount: number | null
  hasBeenScanned?: boolean | null
}

export type OverviewLowStockProduct = {
  id: string
  name: string
  availableQty: number
  minStockThreshold: number
  unit: string
}

export type OverviewInsight = {
  id: string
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

export type DailyChartPoint = {
  date: string
  label: string
  revenue: number
  unitsSold: number
}
