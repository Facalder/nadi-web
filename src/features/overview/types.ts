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
}

export type OverviewLowStockProduct = {
  id: string
  name: string
  stockQty: number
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

export type DailyChartPoint = {
  date: string
  label: string
  revenue: number
  unitsSold: number
}
