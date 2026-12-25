import { z } from 'zod'
import { CUSTOMER_SEGMENTS, PRODUCT_ITEM_TYPES, PRODUCT_UNITS, PROMO_TYPES } from './enums'

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama barang minimal 2 karakter.').max(120),
  sku: z.string().trim().max(40),
  category: z.string().trim().min(1, 'Isi kategori barang.').max(60),
  imageUrl: z
    .string()
    .trim()
    .max(500)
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
  sellPriceIdr: z.number().int().min(0, 'Harga jual tidak boleh minus.').max(1000000000),
  costPriceIdr: z.number().int().min(0, 'Harga modal tidak boleh minus.').max(1000000000),
  stockQty: z.number().int().min(0, 'Stok awal tidak boleh minus.').max(1000000),
  minStockThreshold: z.number().int().min(0, 'Batas stok tipis tidak boleh minus.').max(1000000),
  isActive: z.boolean()
})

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
  code: z.string().trim().min(2, 'Kode promo minimal 2 karakter.').max(40),
  name: z.string().trim().min(2, 'Nama promo minimal 2 karakter.').max(120),
  promoType: z.enum(PROMO_TYPES),
  discountValue: z.number().int().min(1, 'Nilai potongan minimal 1.').max(100000000),
  minPurchaseIdr: z.number().int().min(0, 'Minimal belanja tidak boleh minus.').max(1000000000),
  startsAt: z.string().trim().min(1, 'Pilih tanggal mulai promo.'),
  endsAt: z.string().trim().min(1, 'Pilih tanggal berakhir promo.'),
  isActive: z.boolean()
})

export const purchaseOrderFormSchema = z.object({
  supplierId: z.string().uuid('Pilih pemasok terlebih dahulu.'),
  expectedAt: z.string().trim(),
  notes: z.string().trim().max(500),
  issueNow: z.boolean(),
  productId: z.string().uuid('Pilih barang yang dipesan.'),
  qtyOrdered: z.number().int().min(1, 'Jumlah pesanan minimal 1.').max(100000),
  unitCostIdr: z.number().int().min(0, 'Harga beli tidak boleh minus.').max(1000000000)
})

export const customerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama pelanggan minimal 2 karakter.').max(120),
  phone: z.string().trim().max(30),
  email: z.union([z.literal(''), z.string().trim().email('Format email belum sesuai.').max(120)]),
  address: z.string().trim().max(300),
  segmentTag: z.enum(CUSTOMER_SEGMENTS)
})
