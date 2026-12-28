import 'server-only'
import { z } from 'zod'
import {
  CHAT_WORKFLOW_ACTION_VALUES,
  WORKFLOW_EXECUTION_MODES,
  CHAT_WORKFLOW_TRIGGER_VALUES
} from '@/shared/chat-schemas'
import {
  CALENDAR_EVENT_CATEGORIES,
  CASHFLOW_CATEGORIES,
  CASHFLOW_ENTRY_TYPES,
  CUSTOMER_SEGMENTS,
  PRODUCT_ITEM_TYPES,
  PRODUCT_UNITS,
  type ProductUnit
} from '@/shared/enums'
import { permissionSchema } from '@/shared/permissions'
import { accessOperationActionSchema } from './chat-access-action'
import { inferIngredientUnit } from './chat-catalog-units'
import { salesOrderActionSchema } from './chat-sales-action'
import { recordChangeActionSchema } from './chat-record-action'
import { storeOperationActionSchema } from './chat-store-action'

const productNameSchema = z.string().trim().min(2).max(100)

function withUnit<T extends { name: string; unit?: ProductUnit }>(item: T) {
  return { ...item, unit: item.unit ?? inferIngredientUnit(item.name) }
}

const recipeIngredientInputSchema = z
  .object({
    name: productNameSchema,
    unit: z.enum(PRODUCT_UNITS).optional(),
    qty: z.number().positive().max(100_000),
    costPerUnitIdr: z.number().int().min(0).max(10_000_000).default(0)
  })
  .transform(withUnit)

const recommendedSupplierSchema = z.object({
  name: z.string().trim().min(2).max(100),
  contactName: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(120).optional(),
  leadTimeDays: z.number().int().min(1).max(30).default(2),
  notes: z.string().trim().max(240).optional()
})

export const llmActionSchema = z.discriminatedUnion('kind', [
  recordChangeActionSchema,
  storeOperationActionSchema,
  accessOperationActionSchema,
  salesOrderActionSchema,
  z.object({
    kind: z.literal('promo'),
    name: z.string().trim().min(2).max(80),
    discountValue: z.number().int().min(1).max(50).default(10),
    durationDays: z.number().int().min(1).max(30).default(7)
  }),
  z.object({
    kind: z.literal('workflow'),
    name: z.string().trim().min(3).max(80),
    description: z.string().trim().max(240).default(''),
    triggerType: z.enum(CHAT_WORKFLOW_TRIGGER_VALUES),
    actionType: z.enum(CHAT_WORKFLOW_ACTION_VALUES),
    executionMode: z.enum(WORKFLOW_EXECUTION_MODES).optional(),
    scheduleTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional()
  }),
  z.object({ kind: z.literal('starter_seed') }),
  z.object({
    kind: z.literal('adjust_stock'),
    productName: productNameSchema,
    qtyDelta: z
      .number()
      .int()
      .min(-1_000_000)
      .max(1_000_000)
      .refine((value) => value !== 0, 'qtyDelta tidak boleh 0')
  }),
  z.object({
    kind: z.literal('change_price'),
    productName: productNameSchema,
    newSellPriceIdr: z.number().int().min(1).max(100_000_000)
  }),
  z.object({
    kind: z.literal('create_purchase_order'),
    supplierName: z.string().trim().min(2).max(100).optional(),
    items: z
      .array(
        z.object({
          productName: productNameSchema,
          qty: z.number().int().min(1).max(1_000_000),
          unitCostIdr: z.number().int().min(0).max(100_000_000).optional()
        })
      )
      .min(1)
      .max(12)
  }),
  z.object({
    kind: z.literal('create_menu'),
    menus: z
      .array(
        z.object({
          name: productNameSchema,
          category: z.string().trim().min(2).max(60).default('Minuman'),
          sellPriceIdr: z.number().int().min(0).max(100_000_000),
          requiresKitchen: z.boolean().default(true),
          ingredients: z.array(recipeIngredientInputSchema).min(1).max(16)
        })
      )
      .min(1)
      .max(10),
    suppliers: z.array(recommendedSupplierSchema).max(5).optional()
  }),
  z.object({
    kind: z.literal('catalog_batch'),
    requestedItems: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
    addIngredients: z
      .array(
        z
          .object({
            name: productNameSchema,
            unit: z.enum(PRODUCT_UNITS).optional(),
            costPriceIdr: z.number().int().min(0).max(10_000_000).default(0),
            stockQty: z.number().int().min(0).max(1_000_000).default(0),
            minStockThreshold: z.number().int().min(0).max(1_000_000).default(5)
          })
          .transform(withUnit)
      )
      .max(30)
      .optional(),
    addMenus: z
      .array(
        z.object({
          name: productNameSchema,
          category: z.string().trim().min(2).max(60).default('Minuman'),
          sellPriceIdr: z.number().int().min(0).max(100_000_000),
          requiresKitchen: z.boolean().default(true),
          ingredients: z.array(recipeIngredientInputSchema).min(1).max(16)
        })
      )
      .max(10)
      .optional(),
    updates: z
      .array(
        z.object({
          productName: productNameSchema,
          newName: productNameSchema.optional(),
          newCategory: z.string().trim().min(2).max(60).optional(),
          newSellPriceIdr: z.number().int().min(1).max(100_000_000).optional(),
          qtyDelta: z.number().int().min(-1_000_000).max(1_000_000).optional(),
          newMinStockThreshold: z.number().int().min(0).max(1_000_000).optional(),
          replaceIngredients: z.array(recipeIngredientInputSchema).max(16).optional()
        })
      )
      .max(30)
      .optional(),
    archives: z
      .array(
        z.object({
          productName: productNameSchema,
          archive: z.boolean().default(true)
        })
      )
      .max(30)
      .optional(),
    deletes: z
      .array(
        z.object({
          productName: productNameSchema
        })
      )
      .max(30)
      .optional()
  }),
  z.object({
    kind: z.literal('recommend_suppliers'),
    title: z.string().trim().min(3).max(100).optional(),
    suppliers: z.array(recommendedSupplierSchema).min(1).max(5)
  }),
  z.object({
    kind: z.literal('create_role'),
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(240).optional(),
    permissions: z.array(permissionSchema).min(1).max(40),
    maxPoAmountIdr: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
    maxDiscountPercent: z.number().int().min(0).max(100).nullable().optional()
  }),
  z.object({
    kind: z.literal('create_products'),
    title: z.string().trim().min(3).max(100).optional(),
    products: z
      .array(
        z.object({
          sku: z.string().trim().max(32).optional(),
          name: z.string().trim().min(2).max(100),
          category: z.string().trim().min(2).max(60).default('Menu'),
          itemType: z.enum(PRODUCT_ITEM_TYPES).default('finished_good'),
          unit: z.enum(PRODUCT_UNITS).default('pcs'),
          requiresKitchen: z.boolean().default(false),
          sellPriceIdr: z.number().int().min(0).max(100_000_000).default(0),
          costPriceIdr: z.number().int().min(0).max(100_000_000).default(0),
          stockQty: z.number().int().min(0).max(1_000_000).default(0),
          minStockThreshold: z.number().int().min(0).max(1_000_000).default(5)
        })
      )
      .min(1)
      .max(12)
  }),
  z.object({
    kind: z.literal('create_customers'),
    title: z.string().trim().min(3).max(100).optional(),
    customers: z
      .array(
        z.object({
          fullName: z.string().trim().min(2).max(100),
          phone: z.string().trim().max(30).optional(),
          email: z.string().trim().max(120).optional(),
          address: z.string().trim().max(240).optional(),
          segmentTag: z.enum(CUSTOMER_SEGMENTS).default('new')
        })
      )
      .min(1)
      .max(20)
  }),
  z.object({
    kind: z.literal('create_cashflow'),
    title: z.string().trim().min(3).max(100).optional(),
    entries: z
      .array(
        z.object({
          entryType: z.enum(CASHFLOW_ENTRY_TYPES).default('expense'),
          category: z.enum(CASHFLOW_CATEGORIES).default('operasional'),
          description: z.string().trim().min(2).max(240),
          amountIdr: z.number().int().min(1).max(1_000_000_000)
        })
      )
      .min(1)
      .max(20)
  }),
  z.object({
    kind: z.literal('create_calendar_event'),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    title: z.string().trim().min(2).max(120),
    eventCategory: z.enum(CALENDAR_EVENT_CATEGORIES).default('local_event'),
    isRecurringMonthly: z.boolean().default(false),
    notes: z.string().trim().max(240).optional()
  })
])

export type ParsedChatAction = z.infer<typeof llmActionSchema>
