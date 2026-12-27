import { z } from 'zod'
import { CUSTOMER_SEGMENTS, PRODUCT_ITEM_TYPES, PRODUCT_UNITS, PROMO_TYPES } from './enums'
import { isValidPhoneNumber } from './phone'

const recipeQtySchema = z.number().int().min(1).max(100000)

export const productFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama menu atau bahan minimal 2 karakter.')
      .max(120, 'Nama menu atau bahan maksimal 120 karakter.'),
    sku: z.string().trim().max(40, 'Kode maksimal 40 karakter.'),
    category: z
      .string()
      .trim()
      .min(1, 'Isi kategori menu.')
      .max(60, 'Kategori maksimal 60 karakter.'),
    imageUrl: z
      .string()
      .trim()
      .max(500, 'Tautan foto maksimal 500 karakter.')
      .refine(
        (v) =>
          v === '' ||
          v.startsWith('https://') ||
          /^\/api\/v1\/catalog\/media\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(v),
        { message: 'Gunakan tautan HTTPS atau unggah foto langsung.' }
      ),
    itemType: z.enum(PRODUCT_ITEM_TYPES),
    unit: z.enum(PRODUCT_UNITS),
    requiresKitchen: z.boolean(),
    sellPriceIdr: z
      .number()
      .int('Isi dengan bilangan bulat.')
      .min(0, 'Harga jual tidak boleh minus.')
      .max(1000000000, 'Harga jual maksimal Rp1 miliar.'),
    costPriceIdr: z
      .number()
      .int('Isi dengan bilangan bulat.')
      .min(0, 'Harga modal tidak boleh minus.')
      .max(1000000000, 'Harga modal maksimal Rp1 miliar.'),
    stockQty: z
      .number()
      .int('Isi dengan bilangan bulat.')
      .min(0, 'Stok awal tidak boleh minus.')
      .max(1000000, 'Stok awal maksimal 1.000.000.'),
    minStockThreshold: z
      .number()
      .int('Isi dengan bilangan bulat.')
      .min(0, 'Batas stok tipis tidak boleh minus.')
      .max(1000000, 'Batas stok tipis maksimal 1.000.000.'),
    maxStockThreshold: z
      .number()
      .int('Isi dengan bilangan bulat.')
      .min(0, 'Stok maksimum tidak boleh minus.')
      .max(1000000, 'Stok maksimum paling banyak 1.000.000.')
      .nullable(),
    optionGroupIds: z.array(z.string().uuid()).max(20, 'Maksimal 20 pilihan per menu.'),
    ingredients: z
      .array(z.object({ ingredientId: z.string().uuid(), qtyRequired: z.number() }))
      .max(30, 'Satu resep maksimal 30 bahan.')
      .superRefine((rows, ctx) => {
        if (new Set(rows.map((row) => row.ingredientId)).size !== rows.length) {
          ctx.addIssue({ code: 'custom', message: 'Bahan yang sama hanya boleh sekali.' })
        }
        if (rows.some((row) => !recipeQtySchema.safeParse(row.qtyRequired).success)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Isi takaran setiap bahan dengan bilangan bulat, minimal 1.'
          })
        }
      }),
    isActive: z.boolean()
  })
  .refine((v) => v.maxStockThreshold === null || v.maxStockThreshold >= v.minStockThreshold, {
    path: ['maxStockThreshold'],
    message: 'Stok maksimum tidak boleh di bawah batas stok tipis.'
  })

export const categoryFormSchema = z
  .object({ name: z.string().trim().min(1, 'Isi nama kategori.').max(60) })
  .strict()

export const categoryCreateSchema = categoryFormSchema
  .extend({ itemType: z.enum(PRODUCT_ITEM_TYPES).default('finished_good') })
  .strict()

export const stockAdjustFormSchema = z.object({
  qtyDelta: z
    .number()
    .int()
    .refine((val) => val !== 0, { message: 'Masukkan perubahan stok selain 0.' })
    .refine((val) => val >= -1000000 && val <= 1000000, {
      message: 'Angka perubahan stok terlalu besar.'
    }),
  reason: z.string().trim().max(240)
})

export const supplierFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama pemasok minimal 2 karakter.').max(120),
  contactName: z.string().trim().max(120),
  phone: z.string().trim().max(30),
  email: z.union([z.literal(''), z.string().trim().email('Format email belum sesuai.').max(120)]),
  leadTimeDays: z.number().int().min(0, 'Hari kirim tidak boleh minus.').max(365),
  notes: z.string().trim().max(500)
})

export const promoFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Kode promo minimal 2 karakter.')
    .max(40, 'Kode promo maksimal 40 karakter.'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama promo minimal 2 karakter.')
    .max(120, 'Nama promo maksimal 120 karakter.'),
  promoType: z.enum(PROMO_TYPES),
  discountValue: z
    .number()
    .int('Isi dengan bilangan bulat.')
    .min(1, 'Nilai potongan minimal 1.')
    .max(100000000, 'Nilai potongan maksimal 100.000.000.'),
  minPurchaseIdr: z
    .number()
    .int('Isi dengan bilangan bulat.')
    .min(0, 'Minimal belanja tidak boleh minus.')
    .max(1000000000),
  startsAt: z.string().trim().min(1, 'Pilih tanggal mulai promo.'),
  endsAt: z.string().trim().min(1, 'Pilih tanggal berakhir promo.'),
  isActive: z.boolean()
})

export const purchaseOrderFormSchema = z.object({
  supplierId: z.string().uuid('Pilih pemasok terlebih dahulu.'),
  expectedAt: z.string().trim(),
  notes: z.string().trim().max(500),
  issueNow: z.boolean(),
  productId: z.string().uuid('Pilih bahan atau menu yang dibeli.'),
  qtyOrdered: z
    .number()
    .int('Isi dengan bilangan bulat.')
    .min(1, 'Jumlah pesanan minimal 1.')
    .max(100000, 'Jumlah pesanan maksimal 100.000.'),
  unitCostIdr: z
    .number()
    .int('Isi dengan bilangan bulat.')
    .min(0, 'Harga beli tidak boleh minus.')
    .max(1000000000, 'Harga beli maksimal Rp1 miliar.')
})

const requiredCustomerPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Masukkan nomor WA/HP pelanggan agar tidak tertukar dengan nama yang sama.')
  .max(30, 'Nomor WA/HP maksimal 30 karakter.')
  .refine((val) => isValidPhoneNumber(val), {
    message: 'Nomor WA/HP minimal 8 digit angka (contoh: 081234567890).'
  })

const optionalCustomerPhoneSchema = z
  .string()
  .trim()
  .max(30, 'Nomor WA/HP maksimal 30 karakter.')
  .refine((val) => val === '' || isValidPhoneNumber(val), {
    message: 'Nomor WA/HP minimal 8 digit angka (contoh: 081234567890).'
  })

export const customerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama pelanggan minimal 2 karakter.').max(120),
  phone: requiredCustomerPhoneSchema,
  email: z.union([z.literal(''), z.string().trim().email('Format email belum sesuai.').max(120)]),
  address: z.string().trim().max(300),
  segmentTag: z.enum(CUSTOMER_SEGMENTS)
})

export const customerUpdateFormSchema = customerFormSchema.extend({
  phone: optionalCustomerPhoneSchema
})

export const customerSheetFormSchema = customerFormSchema.extend({ doNotContact: z.boolean() })

export const customerSheetUpdateFormSchema = customerUpdateFormSchema.extend({
  doNotContact: z.boolean()
})

export const quickCustomerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama pelanggan minimal 2 karakter.').max(120),
  phone: requiredCustomerPhoneSchema
})
