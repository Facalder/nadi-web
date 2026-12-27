import 'server-only'

export type TodaySummaryDto = {
  businessDate: string
  revenueIdr: number | null
  transactionCount: number | null
  hasOpenShift: boolean | null
  pendingApprovalCount: number | null
  hasBeenScanned?: boolean | null
  hasRunningScan?: boolean | null
  lowStockCount?: number | null
}
