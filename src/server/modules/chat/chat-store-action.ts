import 'server-only'
import { z } from 'zod'
import { PRODUCT_ITEM_TYPES } from '@/shared/enums'
import { STORE_OPERATIONS } from '@/shared/store-operation'

export const storeOperationActionSchema = z.object({
  kind: z.literal('operate'),
  operation: z.enum(STORE_OPERATIONS),
  target: z.string().trim().max(120).optional(),
  name: z.string().trim().min(1).max(60).optional(),
  itemType: z.enum(PRODUCT_ITEM_TYPES).optional(),
  openingCashIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  actualCashIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  minSelect: z.number().int().min(0).max(30).optional(),
  maxSelect: z.number().int().min(1).max(30).optional(),
  options: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        priceDeltaIdr: z.number().int().min(0).max(100_000_000).default(0)
      })
    )
    .max(30)
    .optional()
})
