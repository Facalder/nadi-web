import { z } from 'zod'
import { CASHFLOW_CATEGORIES, CUSTOMER_SEGMENTS } from './enums'

export const MAX_BATCH_IDS = 50

export const batchIdsSchema = z
  .array(z.string().uuid('ID data tidak valid'))
  .min(1, 'Pilih minimal 1 data')
  .max(MAX_BATCH_IDS, `Maksimal ${MAX_BATCH_IDS} data dalam satu aksi`)
  .transform((ids) => Array.from(new Set(ids)))

export const productBatchPatchSchema = z
  .object({
    isActive: z.boolean().optional(),
    category: z.string().trim().min(1).max(60).optional(),
    requiresKitchen: z.boolean().optional(),
    minStockThreshold: z.number().int().min(0).max(1000000).optional()
  })
  .strict()
  .refine((val) => Object.keys(val).length > 0, {
    message: 'Pilih minimal satu perubahan untuk diterapkan'
  })

export const productBatchActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('archive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('unarchive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('delete'), ids: batchIdsSchema }).strict(),
  z
    .object({
      action: z.literal('update'),
      ids: batchIdsSchema,
      patch: productBatchPatchSchema
    })
    .strict()
])

export const promoBatchActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('archive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('unarchive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('delete'), ids: batchIdsSchema }).strict(),
  z
    .object({
      action: z.literal('update'),
      ids: batchIdsSchema,
      patch: z.object({ isActive: z.boolean() }).strict()
    })
    .strict()
])

export const supplierBatchActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('archive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('unarchive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('delete'), ids: batchIdsSchema }).strict(),
  z
    .object({
      action: z.literal('update'),
      ids: batchIdsSchema,
      patch: z.object({ leadTimeDays: z.number().int().min(0).max(365) }).strict()
    })
    .strict()
])

export const customerBatchActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('archive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('unarchive'), ids: batchIdsSchema }).strict(),
  z.object({ action: z.literal('delete'), ids: batchIdsSchema }).strict(),
  z
    .object({
      action: z.literal('update'),
      ids: batchIdsSchema,
      patch: z
        .object({
          segmentTag: z.enum(CUSTOMER_SEGMENTS).optional(),
          doNotContact: z.boolean().optional()
        })
        .strict()
        .refine((val) => Object.keys(val).length > 0, {
          message: 'Pilih minimal satu perubahan untuk diterapkan'
        })
    })
    .strict()
])

export const cashflowBatchActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('delete'), ids: batchIdsSchema }).strict(),
  z
    .object({
      action: z.literal('update'),
      ids: batchIdsSchema,
      patch: z.object({ category: z.enum(CASHFLOW_CATEGORIES) }).strict()
    })
    .strict()
])

export type BatchActionResult = {
  processedCount: number
  skippedCount: number
  skippedItems: Array<{ id: string; name: string; reason: string }>
}

export type ProductBatchActionInput = z.infer<typeof productBatchActionSchema>
export type PromoBatchActionInput = z.infer<typeof promoBatchActionSchema>
export type SupplierBatchActionInput = z.infer<typeof supplierBatchActionSchema>
export type CustomerBatchActionInput = z.infer<typeof customerBatchActionSchema>
export type CashflowBatchActionInput = z.infer<typeof cashflowBatchActionSchema>
