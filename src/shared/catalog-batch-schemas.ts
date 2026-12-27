import { z } from 'zod'
import { PRODUCT_UNITS } from './enums'

export const catalogBatchIngredientSchema = z.object({
  id: z.string().min(1),
  sku: z.string().min(1).max(32),
  name: z.string().min(1).max(100),
  unit: z.enum(PRODUCT_UNITS),
  costPriceIdr: z.number().int().min(0),
  stockQty: z.number().int().min(0).default(0),
  minStockThreshold: z.number().int().min(0).default(5)
})

export const catalogBatchRecipeLineSchema = z.object({
  ingredientId: z.string().min(1),
  ingredientSku: z.string().min(1).max(32),
  ingredientName: z.string().min(1).max(100),
  unit: z.enum(PRODUCT_UNITS),
  qtyRequired: z.number().int().min(1),
  isNewIngredient: z.boolean(),
  costPerUnitIdr: z.number().int().min(0)
})

export const catalogBatchMenuSchema = z.object({
  id: z.string().min(1),
  sku: z.string().min(1).max(32),
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(60),
  sellPriceIdr: z.number().int().min(0),
  costPriceIdr: z.number().int().min(0),
  requiresKitchen: z.boolean().default(false),
  completeRecipeForId: z.string().optional(),
  ingredients: z.array(catalogBatchRecipeLineSchema).default([])
})

export const catalogBatchUpdateSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1).max(100),
  catalogVersion: z.number().int().min(1),
  before: z.object({
    name: z.string(),
    category: z.string(),
    sellPriceIdr: z.number().int(),
    stockQty: z.number().int(),
    minStockThreshold: z.number().int()
  }),
  after: z.object({
    name: z.string().optional(),
    category: z.string().optional(),
    sellPriceIdr: z.number().int().optional(),
    qtyDelta: z.number().int().optional(),
    minStockThreshold: z.number().int().optional()
  }),
  replaceIngredients: z.array(catalogBatchRecipeLineSchema).optional()
})

export const catalogBatchArchiveSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1).max(100),
  archive: z.boolean()
})

export const catalogBatchDeleteSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1).max(100),
  sku: z.string().nullable().optional()
})

export const catalogBatchIssueSchema = z.object({
  itemName: z.string().min(1),
  reason: z.string().min(1),
  candidates: z.array(z.string()).optional()
})

export const catalogBatchPayloadSchema = z.object({
  summary: z.object({
    newMenus: z.number().int().min(0),
    newIngredients: z.number().int().min(0),
    reusedIngredients: z.number().int().min(0),
    updates: z.number().int().min(0),
    archives: z.number().int().min(0),
    deletes: z.number().int().min(0)
  }),
  newIngredients: z.array(catalogBatchIngredientSchema).default([]),
  newMenus: z.array(catalogBatchMenuSchema).default([]),
  updates: z.array(catalogBatchUpdateSchema).default([]),
  archives: z.array(catalogBatchArchiveSchema).default([]),
  deletes: z.array(catalogBatchDeleteSchema).default([]),
  issues: z.array(catalogBatchIssueSchema).default([]),
  excludedIds: z.array(z.string()).optional()
})

export type CatalogBatchPayload = z.infer<typeof catalogBatchPayloadSchema>
