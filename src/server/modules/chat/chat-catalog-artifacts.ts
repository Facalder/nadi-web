import 'server-only'
import { getServerEnv } from '@/server/env'
import { isSafePriceChange } from '@/server/modules/hitl/hitl-model-output'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { formatIdr, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { hasPermission, type Permission } from '@/shared/permissions'
import type { ParsedChatAction } from './chat-action-schema'
import type { ChatStoreContext } from './chat-context'
import { pickSupplier, resolveProductMention } from './chat-inventory-intent'

type ArtifactResult = {
  proposal?: GeneratedProposalDraft & { id: string }
  extraNote?: string
}

type Product = ChatStoreContext['products'][number]

const canPropose = (ctx: ChatStoreContext, permission: Permission) =>
  hasPermission(ctx.permissions, permission) && hasPermission(ctx.permissions, 'ai:approve_draft')

function findByName<T extends { name: string }>(rows: readonly T[], raw: string): T | null {
  const wanted = raw.trim().toLowerCase()
  const exact = rows.find((row) => row.name.trim().toLowerCase() === wanted)
  if (exact) return exact
  const partial = rows.filter((row) => row.name.toLowerCase().includes(wanted))
  return partial.length === 1 ? partial[0]! : null
}

const notFound = (name: string): ArtifactResult => ({
  extraNote: `Saya belum menemukan "${name}" di data tokomu. Sebutkan namanya persis seperti di daftar.`
})

function lookupProduct(
  ctx: ChatStoreContext,
  raw: string
): { product: Product } | { result: ArtifactResult } {
  const exact = findByName(ctx.products, raw)
  if (exact) return { product: exact }
  const fuzzy = resolveProductMention(raw, ctx.products, /\b(bahan|baku)\b/i.test(raw))
  if (fuzzy.kind === 'found') return { product: fuzzy.product }
  if (fuzzy.kind === 'ambiguous') {
    const names = fuzzy.candidates.map((item) => item.name).join(', ')
    return {
      result: {
        extraNote: `"${raw}" cocok dengan beberapa barang: ${names}. Sebutkan salah satunya.`
      }
    }
  }
  return { result: notFound(raw) }
}

function buildProposal(
  draft: Pick<
    GeneratedProposalDraft,
    | 'actionType'
    | 'dedupeKey'
    | 'title'
    | 'rationaleSummary'
    | 'proposedPayload'
    | 'targetEntityType'
    | 'targetEntityId'
    | 'expectedTargetVersion'
  > & { estimatedImpactIdr?: number }
): ArtifactResult {
  return {
    proposal: {
      id: crypto.randomUUID(),
      riskTier: 2,
      maskedEvidenceRefs: ['chat'],
      estimatedImpactIdr: 0,
      ...draft
    }
  }
}

const productTarget = (product: Product) => ({
  targetEntityType: 'product' as const,
  targetEntityId: product.id,
  expectedTargetVersion: product.catalogVersion
})

export function buildStockAdjustArtifact(
  action: Extract<ParsedChatAction, { kind: 'adjust_stock' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (!canPropose(ctx, 'products:manage')) {
    return { extraNote: 'Jabatanmu belum memiliki izin mengubah stok.' }
  }
  const found = lookupProduct(ctx, action.productName)
  if ('result' in found) return found.result
  const product = found.product
  if (product.hasRecipe) {
    return { extraNote: `Stok ${product.name} dihitung dari resep. Ubah stok bahan bakunya.` }
  }
  const after = product.stockQty + action.qtyDelta
  if (after < 0) {
    return { extraNote: `Stok ${product.name} tidak cukup untuk dikurangi sebanyak itu.` }
  }
  const unit = PRODUCT_UNIT_LABELS[product.unit]
  return buildProposal({
    actionType: 'stock_adjustment_apply',
    dedupeKey: `chat:stock:${product.id}:${action.qtyDelta}`,
    title: `${action.qtyDelta > 0 ? 'Tambah' : 'Kurangi'} stok ${product.name} ${formatNumberId(Math.abs(action.qtyDelta))} ${unit}`,
    rationaleSummary: `Stok ${product.name} berubah dari ${formatNumberId(product.stockQty)} menjadi ${formatNumberId(after)} ${unit} setelah kamu setujui.`,
    proposedPayload: {
      productId: product.id,
      productName: product.name,
      qtyDelta: action.qtyDelta
    },
    ...productTarget(product)
  })
}

export function buildPriceChangeArtifact(
  action: Extract<ParsedChatAction, { kind: 'change_price' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (!canPropose(ctx, 'products:manage')) {
    return { extraNote: 'Jabatanmu belum memiliki izin mengubah harga.' }
  }
  const found = lookupProduct(ctx, action.productName)
  if ('result' in found) return found.result
  const product = found.product
  if (product.itemType === 'raw_material') {
    return {
      extraNote: `${product.name} adalah bahan baku, bukan menu jual, sehingga tidak memiliki harga jual kasir.`
    }
  }
  const maxPriceChangePercent = getServerEnv().AI_MAX_PRICE_CHANGE_PERCENT
  if (!isSafePriceChange(product, action.newSellPriceIdr, maxPriceChangePercent)) {
    return {
      extraNote: `Lewat asisten, harga ${product.name} hanya boleh berubah paling banyak ${maxPriceChangePercent}% dan tidak di bawah modal. Ubah di halaman Produk kalau perlu lebih.`
    }
  }
  return buildProposal({
    actionType: 'price_change_apply',
    dedupeKey: `chat:price:${product.id}:${action.newSellPriceIdr}`,
    title: `Ubah harga ${product.name} jadi ${formatIdr(action.newSellPriceIdr)}`,
    rationaleSummary: `Harga sekarang ${formatIdr(product.sellPriceIdr)}, modal ${formatIdr(product.costPriceIdr)}.`,
    proposedPayload: {
      productId: product.id,
      productName: product.name,
      currentSellPriceIdr: product.sellPriceIdr,
      newSellPriceIdr: action.newSellPriceIdr
    },
    ...productTarget(product)
  })
}

export function buildPurchaseOrderArtifact(
  action: Extract<ParsedChatAction, { kind: 'create_purchase_order' }>,
  ctx: ChatStoreContext
): ArtifactResult {
  if (!canPropose(ctx, 'suppliers:manage')) {
    return { extraNote: 'Jabatanmu belum memiliki izin membuat pesanan beli.' }
  }
  const first = lookupProduct(ctx, action.items[0]!.productName)
  const named = action.supplierName ? findByName(ctx.suppliers, action.supplierName) : null
  const picked =
    named ??
    pickSupplier(
      ctx.suppliers,
      action.supplierName ?? '',
      'product' in first ? first.product : undefined
    )?.supplier
  if (!picked) {
    return {
      extraNote:
        'Belum ada pemasok di tokomu. Tambahkan pemasok dulu, atau minta asisten mencarikan pemasok.'
    }
  }
  const supplier = picked
  const items = new Map<string, Record<string, unknown> & { subtotal: number }>()
  for (const line of action.items) {
    const found = lookupProduct(ctx, line.productName)
    if ('result' in found) return found.result
    const product = found.product
    const unitCostIdr = line.unitCostIdr ?? product.costPriceIdr
    items.set(product.id, {
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      qtyOrdered: line.qty,
      unitCostIdr,
      subtotal: line.qty * unitCostIdr
    })
  }
  const lines = [...items.values()]
  const totalIdr = lines.reduce((sum, line) => sum + line.subtotal, 0)
  return buildProposal({
    actionType: 'po_issue',
    dedupeKey:
      `chat:po:${supplier.id}:${[...items.keys()].sort((a, b) => a.localeCompare(b)).join(',')}`.slice(
        0,
        120
      ),
    title: `Pesan ${lines.length} barang ke ${supplier.name}`,
    rationaleSummary: `Total ${formatIdr(totalIdr)}. Pesanan dibuat setelah kamu setujui.`,
    estimatedImpactIdr: totalIdr,
    proposedPayload: {
      supplierId: supplier.id,
      supplierName: supplier.name,
      items: lines.map(({ subtotal: _subtotal, ...line }) => line)
    },
    targetEntityType: 'purchase_order',
    targetEntityId: null,
    expectedTargetVersion: null
  })
}
