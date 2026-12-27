import 'server-only'
import type { CashflowCategory, PosPaymentMethod } from '@/shared/enums'

export type CashflowWindow = {
  today: string
  offsetMs: number
  sinceDateKey: string | null
  untilDateKey: string | null
  since: Date | null
  until: Date | null
}

export type CashflowFlowDto = { date: string; inflowIdr: number; outflowIdr: number }

export type CashflowBreakdownDto = {
  range: { from: string; to: string; today: string }
  granularity: 'day' | 'month'
  flow: CashflowFlowDto[]
  expenseByCategory: Array<{ category: CashflowCategory; amountIdr: number }>
  salesByPaymentMethod: Array<{
    paymentMethod: PosPaymentMethod
    amountIdr: number
    transactions: number
  }>
}
