import 'server-only'
import type { BusinessType } from '@/shared/enums'
import { formatBusinessType } from '@/shared/format'
import { STARTER_BUNDLES } from '@/shared/starter-bundles'
import {
  starterDataSeedPayloadSchema,
  type StarterDataSeedPayload,
  type StarterSeedProduct
} from '@/shared/starter-seed-schemas'
import { redactFreeTextPii } from './hitl-pii-redactor'
import type { GeneratedInsightDraft, GeneratedProposalDraft } from './hitl.types'

export type ExistingStoreCatalog = {
  products: ReadonlyArray<{
    sku: string | null
    name: string
    itemType: 'finished_good' | 'raw_material'
  }>
  supplierNames: readonly string[]
  categoryCount: number
  recipeCount: number
  salesDaysCount: number
  customerCount: number
}

export type StoreDataGaps = {
  isCatalogEmpty: boolean
  missingMenus: boolean
  missingMaterials: boolean
  missingSuppliers: boolean
  needsStarterSeed: boolean
  gapKey: string
  missingLabels: string[]
  finishedGoodCount: number
  rawMaterialCount: number
  supplierCount: number
}

export function assessStoreDataGaps(catalog: ExistingStoreCatalog): StoreDataGaps {
  const finishedGoodCount = catalog.products.filter((p) => p.itemType === 'finished_good').length
  const rawMaterialCount = catalog.products.filter((p) => p.itemType === 'raw_material').length
  const supplierCount = catalog.supplierNames.length
  const isCatalogEmpty = catalog.products.length === 0
  const missingMenus = finishedGoodCount === 0
  const missingMaterials = rawMaterialCount === 0
  const missingSuppliers = supplierCount === 0
  const missingParts = [
    missingMenus && 'menus',
    missingMaterials && 'materials',
    missingSuppliers && 'suppliers'
  ].filter((x): x is string => Boolean(x))
  const missingLabels = [
    missingMenus && 'menu jual',
    missingMaterials && 'bahan baku',
    missingSuppliers && 'pemasok'
  ].filter((x): x is string => Boolean(x))
  const needsStarterSeed =
    isCatalogEmpty && catalog.salesDaysCount === 0 && catalog.customerCount === 0
  return {
    isCatalogEmpty,
    missingMenus,
    missingMaterials,
    missingSuppliers,
    needsStarterSeed,
    gapKey: missingParts.length === 3 ? 'full' : missingParts.join('_') || 'none',
    missingLabels,
    finishedGoodCount,
    rawMaterialCount,
    supplierCount
  }
}

function normalizeStarterProduct(item: StarterSeedProduct): StarterSeedProduct {
  const name = redactFreeTextPii(item.name).slice(0, 100)
  const rawCat = redactFreeTextPii(item.category).slice(0, 60)
  const catLower = rawCat.trim().toLowerCase()
  const isRaw =
    item.itemType === 'raw_material' ||
    catLower === 'bahan baku' ||
    item.sku.toUpperCase().startsWith('BHN-') ||
    item.sellPriceIdr <= 0
  return isRaw
    ? {
        ...item,
        name,
        category: 'Bahan Baku',
        itemType: 'raw_material',
        requiresKitchen: false,
        sellPriceIdr: 0
      }
    : {
        ...item,
        name,
        category: catLower === 'bahan baku' || rawCat.trim().length < 2 ? 'Menu' : rawCat,
        itemType: 'finished_good',
        sellPriceIdr: Math.max(1000, item.sellPriceIdr)
      }
}

export function sanitizeStarterSeedPayload(
  rawPayload: unknown,
  existing: Pick<ExistingStoreCatalog, 'products' | 'supplierNames'>,
  fallbackBusinessLabel: string
): StarterDataSeedPayload | null {
  const parsed = starterDataSeedPayloadSchema.safeParse(rawPayload)
  if (!parsed.success) return null

  const existingSkus = new Set(
    existing.products.map((p) => p.sku?.trim().toUpperCase()).filter((s): s is string => Boolean(s))
  )
  const existingProductNames = new Set(existing.products.map((p) => p.name.trim().toLowerCase()))
  const existingMaterialSkus = new Set(
    existing.products
      .filter((p) => p.itemType === 'raw_material' && p.sku)
      .map((p) => p.sku!.trim().toUpperCase())
  )
  const existingSuppliers = new Set(existing.supplierNames.map((n) => n.trim().toLowerCase()))

  const seenSkus = new Set<string>()
  const seenNames = new Set<string>()
  const products = parsed.data.products.map(normalizeStarterProduct).filter((item) => {
    const skuKey = item.sku.toUpperCase()
    const nameKey = item.name.toLowerCase()
    if (
      existingSkus.has(skuKey) ||
      existingProductNames.has(nameKey) ||
      seenSkus.has(skuKey) ||
      seenNames.has(nameKey)
    ) {
      return false
    }
    seenSkus.add(skuKey)
    seenNames.add(nameKey)
    return true
  })

  const addedFinishedSkus = new Set(
    products.filter((p) => p.itemType === 'finished_good').map((p) => p.sku)
  )
  const validMaterialSkus = new Set([
    ...existingMaterialSkus,
    ...products.filter((p) => p.itemType === 'raw_material').map((p) => p.sku)
  ])
  const seenPairs = new Set<string>()
  const recipes = parsed.data.recipes.filter((recipe) => {
    const pairKey = `${recipe.productSku}:${recipe.ingredientSku}`
    if (
      seenPairs.has(pairKey) ||
      !addedFinishedSkus.has(recipe.productSku) ||
      !validMaterialSkus.has(recipe.ingredientSku)
    ) {
      return false
    }
    seenPairs.add(pairKey)
    return true
  })

  const seenSup = new Set<string>()
  const suppliers = parsed.data.suppliers
    .map((s) => ({
      name: redactFreeTextPii(s.name).slice(0, 100),
      leadTimeDays: s.leadTimeDays,
      ...(s.notes ? { notes: redactFreeTextPii(s.notes).slice(0, 240) } : {})
    }))
    .filter((s) => {
      const key = s.name.toLowerCase()
      if (existingSuppliers.has(key) || seenSup.has(key)) return false
      seenSup.add(key)
      return true
    })
  if (products.length === 0 && suppliers.length === 0) return null
  const businessLabel = redactFreeTextPii(parsed.data.businessLabel || fallbackBusinessLabel).slice(
    0,
    80
  )
  return { businessLabel, products, recipes, suppliers }
}

export function describeStarterCounts(payload: StarterDataSeedPayload): string {
  const menus = payload.products.filter((p) => p.itemType === 'finished_good').length
  const materials = payload.products.filter((p) => p.itemType === 'raw_material').length
  const recipes = new Set(payload.recipes.map((r) => r.productSku)).size
  const suppliers = payload.suppliers.length
  return [
    menus > 0 ? `${menus} menu` : '',
    materials > 0 ? `${materials} bahan baku` : '',
    recipes > 0 ? `${recipes} resep dasar` : '',
    suppliers > 0 ? `${suppliers} pemasok` : ''
  ]
    .filter(Boolean)
    .join(', ')
}

export function buildStarterSeedProposalDraft(options: {
  businessType: BusinessType
  businessTypeLabel: string | null
  existing: ExistingStoreCatalog
  gaps: StoreDataGaps
  llmPayload?: unknown
  llmRationale?: string
}): GeneratedProposalDraft | null {
  if (!options.gaps.needsStarterSeed) return null
  const label = formatBusinessType(options.businessType, options.businessTypeLabel)
  const fromLlm = options.llmPayload
    ? sanitizeStarterSeedPayload(options.llmPayload, options.existing, label)
    : null

  let payload = fromLlm
  if (!payload) {
    const bundle = STARTER_BUNDLES[options.businessType]
    const wantedProducts = bundle.products.filter((item) =>
      item.itemType === 'finished_good' ? options.gaps.missingMenus : options.gaps.missingMaterials
    )
    const wantedSuppliers = options.gaps.missingSuppliers ? [...bundle.suppliers] : []
    payload = sanitizeStarterSeedPayload(
      {
        businessLabel: label,
        products: wantedProducts,
        recipes: options.gaps.missingMenus ? [...bundle.recipes] : [],
        suppliers: wantedSuppliers
      },
      options.existing,
      label
    )
  }
  if (!payload) return null

  const summary = describeStarterCounts(payload)
  return {
    riskTier: 1,
    actionType: 'starter_data_seed',
    dedupeKey: `starter_seed:${options.gaps.gapKey}`,
    title: `Tambahkan data awal ${payload.businessLabel}`,
    rationaleSummary:
      options.llmRationale?.trim() ||
      `Toko belum memiliki ${options.gaps.missingLabels.join(', ')}. Asisten menyiapkan ${summary} agar kasir, stok, dan belanja stok bisa langsung dipakai.`,
    maskedEvidenceRefs: [`business_type:${options.businessType}`],
    estimatedImpactIdr: 0,
    proposedPayload: payload as unknown as Record<string, unknown>,
    targetEntityType: 'workspace',
    targetEntityId: null,
    expectedTargetVersion: null
  }
}

export function buildDataReadinessInsight(options: {
  businessType: BusinessType
  businessTypeLabel: string | null
  gaps: StoreDataGaps
  starterProposal: GeneratedProposalDraft | null
  salesDaysCount: number
  hasModelInsight: boolean
}): GeneratedInsightDraft | null {
  const label = formatBusinessType(options.businessType, options.businessTypeLabel)
  if (options.gaps.needsStarterSeed) {
    if (options.hasModelInsight) return null
    const payload = options.starterProposal
      ? (options.starterProposal.proposedPayload as unknown as StarterDataSeedPayload)
      : null
    const prepared = payload ? describeStarterCounts(payload) : ''
    return {
      insightType: 'data_readiness',
      healthStatus: 'attention',
      severity: options.gaps.isCatalogEmpty ? 'warning' : 'info',
      title: options.gaps.isCatalogEmpty
        ? `Data awal ${label} masih kosong`
        : `Data awal ${label} belum lengkap`,
      summaryText: prepared
        ? `Toko belum memiliki ${options.gaps.missingLabels.join(', ')}. Asisten sudah menyiapkan rekomendasi ${prepared} di Perlu Keputusan agar bisa langsung kamu tambahkan.`
        : `Toko belum memiliki ${options.gaps.missingLabels.join(', ')}. Lengkapi data tersebut agar analisis stok dan perkiraan ramai berjalan.`,
      metrics: {
        businessType: options.businessType,
        missingLabels: options.gaps.missingLabels,
        hasStarterProposal: Boolean(payload)
      },
      productId: null
    }
  }
  if (options.salesDaysCount === 0 && !options.hasModelInsight) {
    return {
      insightType: 'data_readiness',
      healthStatus: 'healthy',
      severity: 'info',
      title: 'Menu sudah siap, tinggal mulai transaksi',
      summaryText: `Toko sudah punya ${options.gaps.finishedGoodCount} menu dan ${options.gaps.rawMaterialCount} bahan baku, tapi belum ada transaksi. Catat penjualan di Kasir atau impor riwayat penjualan agar perkiraan ramai aktif.`,
      metrics: {
        finishedGoodCount: options.gaps.finishedGoodCount,
        rawMaterialCount: options.gaps.rawMaterialCount,
        supplierCount: options.gaps.supplierCount
      },
      productId: null
    }
  }
  return null
}
