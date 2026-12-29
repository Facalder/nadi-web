import 'server-only'
import { z } from 'zod'
import { formatIdr } from '@/shared/format'
import type { GeneratedProposalDraft } from './hitl.types'

export const MAX_PRICE_CHANGE_RATIO = 0.2

export function buildScanSystemPrompt(maxPriceChangePercent = 20): string {
  return [
    'Kamu asisten toko makanan dan minuman. Pembelian stok sudah dihitung sistem, jangan usulkan pembelian atau ubah angka stok.',
    'Balas JSON saja dengan bentuk {"insights":[{"title":"","summaryText":"","severity":"info"}],"proposals":[...]}.',
    'Bentuk usulan harga: {"actionType":"price_change_apply","rationaleSummary":"","proposedPayload":{"productId":"","newSellPriceIdr":0}}.',
    'Bentuk usulan promo: {"actionType":"promo_draft","rationaleSummary":"","proposedPayload":{"name":"","discountValue":10,"durationDays":7}}.',
    `Harga baru paling jauh ${maxPriceChangePercent}% dari harga sekarang dan tidak di bawah harga modal.`,
    'Jika ada saran promo atau harga yang sudah pernah dibuat/aktif sebelumnya, JANGAN ulangi yang sama; buat rekomendasi alternatif lain yang berbeda dan tetap relevan.',
    'Pakai bahasa Indonesia sehari-hari dengan sapaan kamu. Sebut menu atau bahan, toko, dan belanja stok; hindari istilah sistem. Tulis nominal seperti Rp1.245.000.'
  ].join(' ')
}

export const SCAN_SYSTEM_PROMPT = buildScanSystemPrompt()

export const EMPTY_STORE_SYSTEM_PROMPT = [
  'Kamu asisten toko makanan dan minuman. Toko ini masih baru atau data awalnya belum lengkap (lihat businessType, businessTypeLabel, dan dataSummary).',
  'Balas JSON saja dengan bentuk {"insights":[{"insightType":"data_readiness","severity":"warning","title":"","summaryText":""}],"proposals":[...]}.',
  'Susun 1 saran dengan actionType "starter_data_seed" berisi data awal yang sesuai jenis usaha toko.',
  'Pisahkan dengan tegas antara MENU JUAL (itemType "finished_good": makanan/minuman/camilan siap jual di kasir, unit "porsi" atau "pcs", sellPriceIdr >= 1000, kategori menu bukan "Bahan Baku") dan BAHAN BAKU (itemType "raw_material": stok mentah dapur yang tidak dijual langsung di kasir, category wajib "Bahan Baku", sellPriceIdr wajib 0, requiresKitchen wajib false, unit "gram"|"ml"|"kg"|"liter"|"pcs", costPriceIdr modal per 1 satuan, SKU awalan BHN-).',
  'Bentuk proposedPayload: {"businessLabel":"","products":[{"sku":"KOPI-01","name":"","category":"","itemType":"finished_good|raw_material","unit":"pcs|gram|ml|kg|liter|porsi","requiresKitchen":true,"sellPriceIdr":22000,"costPriceIdr":9000,"stockQty":0,"minStockThreshold":10}],"recipes":[{"productSku":"KOPI-01","ingredientSku":"BHN-01","qtyRequired":18}],"suppliers":[{"name":"","leadTimeDays":2,"notes":""}]}.',
  'Aturan: maksimal 6 menu jual, 6 bahan baku, 12 resep, 3 pemasok. SKU huruf besar/angka/tanda hubung. Untuk menu beresep isi stockQty 0 dan isi stok memadai pada raw_material.',
  'Pakai bahasa Indonesia sehari-hari tanpa istilah teknis. Tulis nominal seperti Rp22.000.'
].join(' ')

export type PricedProduct = {
  id: string
  name: string
  sellPriceIdr: number
  costPriceIdr: number
  catalogVersion: number
}

export function isSafePriceChange(
  product: { sellPriceIdr: number; costPriceIdr: number },
  nextPriceIdr: number,
  maxChangePercent = MAX_PRICE_CHANGE_RATIO * 100
): boolean {
  const ratio = maxChangePercent / 100
  return (
    nextPriceIdr !== product.sellPriceIdr &&
    nextPriceIdr >= product.costPriceIdr &&
    Math.abs(nextPriceIdr - product.sellPriceIdr) <= product.sellPriceIdr * ratio
  )
}

const priceSchema = z.object({
  productId: z.string().min(1),
  newSellPriceIdr: z.number().int().min(1)
})

const promoSchema = z.object({
  name: z.string().trim().min(2).max(80),
  discountValue: z.number().int().min(1),
  durationDays: z.number().int().min(1).max(30).default(7)
})

function toPriceDraft(
  draft: GeneratedProposalDraft,
  products: ReadonlyMap<string, PricedProduct>,
  maxPriceChangePercent?: number
): GeneratedProposalDraft | null {
  const parsed = priceSchema.safeParse(draft.proposedPayload)
  if (!parsed.success) return null
  const product = products.get(parsed.data.productId)
  if (!product || !isSafePriceChange(product, parsed.data.newSellPriceIdr, maxPriceChangePercent)) {
    return null
  }
  return {
    ...draft,
    riskTier: 2,
    actionType: 'price_change_apply',
    dedupeKey: `price:${product.id}`,
    title: `Ubah harga ${product.name} jadi ${formatIdr(parsed.data.newSellPriceIdr)}`,
    estimatedImpactIdr: 0,
    proposedPayload: {
      productId: product.id,
      productName: product.name,
      currentSellPriceIdr: product.sellPriceIdr,
      newSellPriceIdr: parsed.data.newSellPriceIdr
    },
    targetEntityType: 'product',
    targetEntityId: product.id,
    expectedTargetVersion: product.catalogVersion
  }
}

function toPromoDraft(
  draft: GeneratedProposalDraft,
  maxDiscountPercent: number
): GeneratedProposalDraft | null {
  const parsed = promoSchema.safeParse(draft.proposedPayload)
  if (!parsed.success || parsed.data.discountValue > maxDiscountPercent) return null
  return {
    ...draft,
    riskTier: 1,
    actionType: 'promo_draft',
    dedupeKey: `promo:${parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title: `Promo ${parsed.data.name} diskon ${parsed.data.discountValue}%`,
    estimatedImpactIdr: 0,
    proposedPayload: { ...parsed.data, promoType: 'percentage' },
    targetEntityType: 'promo',
    targetEntityId: null,
    expectedTargetVersion: null
  }
}

export function acceptModelProposals(
  drafts: readonly GeneratedProposalDraft[],
  limits: {
    products: ReadonlyMap<string, PricedProduct>
    maxDiscountPercent: number
    maxPriceChangePercent?: number
  }
): GeneratedProposalDraft[] {
  return drafts
    .map((draft) => {
      if (draft.actionType === 'price_change_apply') {
        return toPriceDraft(draft, limits.products, limits.maxPriceChangePercent)
      }
      if (draft.actionType === 'promo_draft' || draft.actionType === 'promo_activate') {
        return toPromoDraft(draft, limits.maxDiscountPercent)
      }
      return null
    })
    .filter((draft): draft is GeneratedProposalDraft => draft !== null)
}
