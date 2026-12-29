import { z } from 'zod'
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS } from './enums'

export const STARTER_SKU_RE = /^[A-Z0-9-]{2,32}$/

export const starterSeedProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(
      z
        .string()
        .regex(STARTER_SKU_RE, 'Kode menu hanya boleh huruf besar, angka, dan tanda hubung.')
    ),
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(100),
  category: z.string().trim().min(2, 'Kategori minimal 2 karakter.').max(60),
  itemType: z.enum(PRODUCT_ITEM_TYPES),
  unit: z.enum(PRODUCT_UNITS),
  requiresKitchen: z.boolean().default(false),
  sellPriceIdr: z
    .number()
    .int('Isi angka bulat.')
    .min(0, 'Harga tidak boleh negatif.')
    .max(100_000_000),
  costPriceIdr: z
    .number()
    .int('Isi angka bulat.')
    .min(0, 'Modal tidak boleh negatif.')
    .max(100_000_000),
  stockQty: z.number().int('Isi angka bulat.').min(0, 'Stok tidak boleh negatif.').max(1_000_000),
  minStockThreshold: z
    .number()
    .int('Isi angka bulat.')
    .min(0, 'Batas minimum tidak boleh negatif.')
    .max(1_000_000),
  completeRecipe: z.boolean().optional()
})

export const starterSeedRecipeSchema = z.object({
  productSku: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(STARTER_SKU_RE)),
  ingredientSku: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(STARTER_SKU_RE)),
  qtyRequired: z.number().int().min(1).max(100_000)
})

export const starterSeedSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Nama pemasok minimal 2 karakter.').max(100),
  contactName: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  leadTimeDays: z.number().int().min(1).max(30).default(2),
  notes: z.string().trim().max(240).optional()
})

export const starterDataSeedPayloadSchema = z
  .object({
    businessLabel: z.string().trim().min(2).max(80).default('Usaha F&B'),
    products: z.array(starterSeedProductSchema).max(24).default([]),
    recipes: z.array(starterSeedRecipeSchema).max(24).default([]),
    suppliers: z.array(starterSeedSupplierSchema).max(5).default([])
  })
  .superRefine((value, ctx) => {
    const finishedCount = value.products.filter((item) => item.itemType === 'finished_good').length
    const rawCount = value.products.filter((item) => item.itemType === 'raw_material').length
    if (finishedCount > 12) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['products'],
        message: 'Maksimal 12 menu jual dalam satu saran.'
      })
    }
    if (rawCount > 12) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['products'],
        message: 'Maksimal 12 bahan baku dalam satu saran.'
      })
    }
    if (value.products.length === 0 && value.suppliers.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['products'],
        message: 'Pilih minimal satu menu, bahan, atau pemasok.'
      })
    }
  })

export type StarterSeedProduct = z.infer<typeof starterSeedProductSchema>
export type StarterSeedRecipe = z.infer<typeof starterSeedRecipeSchema>
export type StarterSeedSupplier = z.infer<typeof starterSeedSupplierSchema>
export type StarterDataSeedPayload = z.infer<typeof starterDataSeedPayloadSchema>

export const starterSeedEditFormSchema = z
  .object({
    businessLabel: z.string().trim().min(2).max(80),
    products: z
      .array(
        starterSeedProductSchema.extend({
          requiresKitchen: z.boolean(),
          selected: z.boolean()
        })
      )
      .max(24),
    recipes: z.array(starterSeedRecipeSchema).max(24),
    suppliers: z
      .array(
        starterSeedSupplierSchema.extend({
          leadTimeDays: z.number().int().min(1).max(30),
          selected: z.boolean()
        })
      )
      .max(5)
  })
  .refine(
    (value) =>
      value.products.some((item) => item.selected) || value.suppliers.some((item) => item.selected),
    {
      message: 'Pilih minimal satu menu, bahan, atau pemasok untuk ditambahkan.',
      path: ['products']
    }
  )

export type StarterSeedEditFormValue = z.infer<typeof starterSeedEditFormSchema>

export const starterDraftRequestSchema = z
  .object({
    businessTypeLabel: z
      .string()
      .trim()
      .min(2, 'Jenis usaha minimal 2 karakter.')
      .max(40, 'Jenis usaha maksimal 40 karakter.'),
    workspaceName: z.string().trim().max(100).optional()
  })
  .strict()

export type StarterDraftRequest = z.infer<typeof starterDraftRequestSchema>

export const starterDraftResponseSchema = z.object({
  businessLabel: z.string().trim().min(2).max(80),
  source: z.enum(['ai', 'fallback']),
  items: z.array(starterSeedProductSchema).min(1).max(12)
})

export type StarterDraftResponse = z.infer<typeof starterDraftResponseSchema>
