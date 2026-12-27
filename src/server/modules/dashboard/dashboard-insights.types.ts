import 'server-only'

export type SalesInsightFilters = {
  category?: string
  productId?: string
}

export type DailySalesDto = { date: string; revenueIdr: number; units: number }

export type MenuSalesDto = {
  productId: string
  name: string
  units: number
  revenueIdr: number
  grossProfitIdr: number | null
}

export type HourlySalesDto = { weekday: number; hour: number; transactions: number }

export type SalesInsightDto = {
  range: { from: string; to: string; today: string }
  daily: DailySalesDto[]
  comparison: {
    days: number
    currentIdr: number
    previousIdr: number
    currentUnits: number
    previousUnits: number
  }
  topMenus: MenuSalesDto[]
  hourly: HourlySalesDto[]
  activeDays: number[]
  categories: string[]
  selectedMenu: { productId: string; name: string } | null
  lastSevenDaysRevenueIdr: number
  hasAnySales: boolean
}
