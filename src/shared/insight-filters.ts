import { z } from 'zod'
import { CASHFLOW_CATEGORIES, CASHFLOW_SUMMARY_PERIODS, POS_PAYMENT_METHODS } from './enums'

export const INSIGHT_PRESET_DAYS = [7, 30, 90] as const
export const INSIGHT_MAX_DAYS = 92
export const CASHFLOW_MAX_DAYS = 366

const DAY_MS = 86_400_000

export function daysInRange(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1
}

export const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal wajib YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Tanggal tidak dikenal')

function checkRange(maxDays: number) {
  return (value: { from?: string; to?: string }, ctx: z.RefinementCtx) => {
    const { from, to } = value
    if (!from && !to) return
    if (!from || !to) {
      ctx.addIssue({ code: 'custom', path: ['from'], message: 'Isi tanggal awal dan akhir' })
    } else if (from > to) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'Tanggal akhir sebelum tanggal awal' })
    } else if (daysInRange(from, to) > maxDays) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: `Rentang maksimal ${maxDays} hari` })
    }
  }
}

export const salesInsightQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(INSIGHT_MAX_DAYS).optional(),
    from: dateKeySchema.optional(),
    to: dateKeySchema.optional(),
    category: z.string().trim().min(1).max(60).optional(),
    productId: z.string().trim().min(1).max(64).optional()
  })
  .superRefine(checkRange(INSIGHT_MAX_DAYS))

export type SalesInsightQuery = z.infer<typeof salesInsightQuerySchema>

const cashflowRangeShape = {
  period: z.enum(CASHFLOW_SUMMARY_PERIODS).default('30d'),
  from: dateKeySchema.optional(),
  to: dateKeySchema.optional()
}

export const cashflowRangeQuerySchema = z
  .object(cashflowRangeShape)
  .superRefine(checkRange(CASHFLOW_MAX_DAYS))

export type CashflowRangeQuery = z.infer<typeof cashflowRangeQuerySchema>

export const cashflowBreakdownQuerySchema = z
  .object({
    ...cashflowRangeShape,
    category: z.enum(CASHFLOW_CATEGORIES).optional(),
    paymentMethod: z.enum(POS_PAYMENT_METHODS).optional()
  })
  .superRefine(checkRange(CASHFLOW_MAX_DAYS))
  .refine((value) => !(value.category && value.paymentMethod), {
    path: ['paymentMethod'],
    message: 'Pilih kategori pengeluaran atau cara bayar, tidak keduanya'
  })

export type CashflowBreakdownQuery = z.infer<typeof cashflowBreakdownQuerySchema>
