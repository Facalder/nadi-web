import 'server-only'
import { z } from 'zod'
import type { AppDatabase } from '@/server/db/client'
import { PRODUCT_ITEM_TYPES } from '@/shared/enums'
import { optionGroupFormSchema } from '@/shared/menu-options'
import { STORE_OPERATIONS } from '@/shared/store-operation'

export const storePayloadSchema = z.object({
  operation: z.enum(STORE_OPERATIONS),
  targetId: z.string().min(1).optional(),
  label: z.string().max(240),
  name: z.string().trim().min(1).max(60).optional(),
  itemType: z.enum(PRODUCT_ITEM_TYPES).optional(),
  openingCashIdr: z.number().int().min(0).max(1_000_000_000).optional(),
  actualCashIdr: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  group: optionGroupFormSchema.optional()
})

export type StorePayload = z.infer<typeof storePayloadSchema>

export type StoreExecution = {
  entityType: string
  entityId: string
  write: (db: AppDatabase) => Promise<void>
}
