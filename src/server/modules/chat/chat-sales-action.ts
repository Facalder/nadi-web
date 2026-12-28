import 'server-only'
import { z } from 'zod'
import { POS_PAYMENT_METHODS } from '@/shared/enums'

export const salesOrderActionSchema = z.object({
  kind: z.literal('sales_order'),
  items: z
    .array(
      z.object({
        productName: z.string().trim().min(2).max(100),
        qty: z.number().int().min(1).max(99),
        note: z.string().trim().max(120).optional()
      })
    )
    .min(1)
    .max(12),
  orderType: z.enum(['dine_in', 'takeaway']).default('takeaway'),
  tableLabel: z.string().trim().max(20).optional(),
  customerName: z.string().trim().max(80).optional(),
  paymentMethod: z.enum(POS_PAYMENT_METHODS).optional()
})
