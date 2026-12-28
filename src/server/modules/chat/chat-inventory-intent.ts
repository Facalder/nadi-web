import 'server-only'
import { isChatQuestion } from '@/shared/chat-question'
import { formatIdr, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { normalizeCatalogName } from './chat-catalog-units'
import type { ChatStoreContext } from './chat-context'
import type { ParsedChatAction, ParsedChatReply } from './chat-intent'

type Product = ChatStoreContext['products'][number]
type Supplier = ChatStoreContext['suppliers'][number]

export type InventoryIntent = {
  reply: string
  followups: string[]
  action: ParsedChatAction | null
}

const STOP_WORDS = new Set(
  'aku bahan baku banyak barang belanja belanjakan beli belikan buat buatkan bungkus dan dari dengan dong ganti gram jadi kamu kurangi kurangin lagi langsung liter menjadi menu naikkan order pack pcs pemasok pesan pesankan porsi produk restock saya sebanyak sekarang stock stok supplier tambah tambahin tambahkan tolong turunkan ubah untuk update yang'.split(
    ' '
  )
)

const PURCHASE_PATTERN =
  /\b(beli|belikan|belanja|belanjakan|pesan|pesankan|order|restock|kulak)\w*/i
const STOCK_PATTERN =
  /\b(tambah|tambahin|tambahkan|kurangi|kurangin|update|ubah|ganti|set|isi|naikkan|turunkan)\w*\b[^.?!]{0,50}\b(stok|stock)\b|\b(stok|stock)\b[^.?!]{0,50}\b(tambah|update|ubah|ganti|jadi|menjadi|sebanyak)\b/i
const QUESTION_PATTERN = /^\s*(apa|apakah|bagaimana|gimana|kenapa|mengapa|berapa|kapan|siapa)\b/i
const CUSTOMER_PATTERN = /\b(pelanggan|customer|whatsapp|promo)\b/i
const DECREASE_PATTERN = /\b(kurangi|kurangin|turunkan|buang|potong)\w*/i
const ABSOLUTE_PATTERN = /\b(jadi|menjadi|sama dengan)\s*\d/i

function tokensOf(text: string): string[] {
  return normalizeCatalogName(text)
    .split(' ')
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token))
}

function extractQty(message: string): number | null {
  const cleaned = message
    .replace(/rp\s?[\d.,]+/gi, ' ')
    .replace(/[\d.,]+\s?(rb|ribu|k|juta|jt)\b/gi, ' ')
  const match = /(\d{1,3}(?:[.,]\d{3})+|\d+)/.exec(cleaned)
  if (!match) return null
  const value = Number(match[1]!.replace(/[.,]/g, ''))
  return Number.isInteger(value) && value > 0 ? value : null
}

export type ProductResolution =
  | { kind: 'found'; product: Product }
  | { kind: 'ambiguous'; candidates: Product[] }
  | { kind: 'none' }

export function resolveProductMention(
  text: string,
  products: readonly Product[],
  preferRaw: boolean
): ProductResolution {
  const norm = normalizeCatalogName(text)
  const words = new Set(tokensOf(text))
  const scored = products
    .map((product) => {
      const nameNorm = normalizeCatalogName(product.name)
      if (nameNorm && norm.includes(nameNorm)) return { product, score: 100 + nameNorm.length }
      const parts = tokensOf(product.name)
      const matched = parts.filter((part) => words.has(part)).length
      if (matched === 0) return { product, score: 0 }
      const isRaw = product.itemType === 'raw_material'
      const bonus = preferRaw ? (isRaw ? 3 : 0) : isRaw ? 0 : 1
      return { product, score: 10 * matched + (5 * matched) / parts.length + bonus }
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
  const best = scored[0]
  if (!best) return { kind: 'none' }
  const rivals = scored.filter((row) => best.score - row.score < 0.5)
  if (rivals.length > 1) {
    return { kind: 'ambiguous', candidates: rivals.slice(0, 4).map((row) => row.product) }
  }
  return { kind: 'found', product: best.product }
}

export function pickSupplier(
  suppliers: readonly Supplier[],
  text: string,
  product?: Pick<Product, 'name' | 'category'>
): { supplier: Supplier; guessed: boolean } | null {
  if (suppliers.length === 0) return null
  const words = new Set(normalizeCatalogName(text).split(' '))
  const productWords = new Set(tokensOf(`${product?.name ?? ''} ${product?.category ?? ''}`))
  const scored = suppliers
    .map((supplier) => {
      const parts = normalizeCatalogName(supplier.name)
        .split(' ')
        .filter((part) => part.length >= 3 && !STOP_WORDS.has(part))
      const named = parts.filter((part) => words.has(part)).length
      const related = parts.filter((part) => productWords.has(part)).length
      return { supplier, score: named * 3 + related }
    })
    .sort((a, b) => b.score - a.score)
  const best = scored[0]!
  return { supplier: best.supplier, guessed: best.score === 0 && suppliers.length > 1 }
}

function defaultQty(product: Product): number {
  return Math.max(product.minStockThreshold * 2 - product.stockQty, product.minStockThreshold, 1)
}

function ambiguousReply(candidates: Product[]): InventoryIntent {
  const names = candidates.map((item) => item.name)
  return {
    reply: `Maksudmu yang mana: ${names.join(' atau ')}? Sebutkan nama lengkapnya supaya aku siapkan.`,
    followups: names.map((name) => name.slice(0, 80)),
    action: null
  }
}

function findMention(
  message: string,
  products: readonly Product[],
  recent: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>,
  preferRaw: boolean
): ProductResolution {
  const direct = resolveProductMention(message, products, preferRaw)
  if (direct.kind !== 'none') return direct
  for (const turn of [...recent].reverse().slice(0, 4)) {
    const found = resolveProductMention(turn.content, products, preferRaw)
    if (found.kind === 'found') return found
  }
  return { kind: 'none' }
}

function buildPurchaseIntent(
  message: string,
  ctx: ChatStoreContext,
  product: Product,
  qty: number | null
): InventoryIntent {
  const picked = pickSupplier(ctx.suppliers, message, product)
  if (!picked) {
    return {
      reply:
        'Belum ada pemasok di tokomu, jadi pesanan belum bisa dibuat. Tambahkan pemasok dulu di menu Pemasok, atau minta aku mencarikan pemasok.',
      followups: ['Carikan pemasok untuk bahan ini'],
      action: null
    }
  }
  const orderQty = qty ?? defaultQty(product)
  const unit = PRODUCT_UNIT_LABELS[product.unit]
  const total = orderQty * product.costPriceIdr
  const guess = picked.guessed ? ' Pemasok ini aku pilih otomatis, ganti kalau perlu.' : ''
  const stockLine = `Stok ${product.name} sekarang ${formatNumberId(product.stockQty)} ${unit}, sedangkan batas aman ${formatNumberId(product.minStockThreshold)} ${unit}.`
  const qtyLine =
    qty === null
      ? `Jumlah tidak kamu sebutkan, jadi aku usulkan ${formatNumberId(orderQty)} ${unit} agar stok kembali aman.`
      : `Jumlah pesanan ${formatNumberId(orderQty)} ${unit} sesuai permintaanmu.`
  const costLine =
    total > 0
      ? `Harga beli ${formatIdr(product.costPriceIdr)} per ${unit}, jadi total sekitar ${formatIdr(total)}.`
      : 'Harga beli belum tercatat, jadi total biaya belum bisa dihitung. Kamu bisa mengisinya saat meninjau pesanan.'
  const supplierLine = `Pesanan akan dikirim ke ${picked.supplier.name}.${guess}`
  return {
    reply: [
      `Aku sudah menyiapkan pesanan beli ${product.name}.`,
      `${stockLine} ${qtyLine}`,
      `${supplierLine} ${costLine}`,
      'Pesanan ini belum dibuat. Periksa kartu di bawah, lalu tekan Setujui jika sudah sesuai, atau Tolak jika ingin membatalkan. Setelah disetujui, pesanan langsung tercatat dan stok bertambah saat barang kamu terima.'
    ].join('\n\n'),
    followups: [],
    action: {
      kind: 'create_purchase_order',
      supplierName: picked.supplier.name,
      items: [{ productName: product.name, qty: orderQty }]
    }
  }
}

function buildStockIntent(message: string, product: Product, qty: number): InventoryIntent {
  const unit = PRODUCT_UNIT_LABELS[product.unit]
  const absolute = ABSOLUTE_PATTERN.test(message) && !DECREASE_PATTERN.test(message)
  const delta = absolute ? qty - product.stockQty : DECREASE_PATTERN.test(message) ? -qty : qty
  if (delta === 0) {
    return {
      reply: [
        `Stok ${product.name} sudah ${formatNumberId(product.stockQty)} ${unit}, sama dengan angka yang kamu minta.`,
        'Jadi tidak ada yang perlu diubah. Kalau mau menambah atau mengurangi, sebutkan jumlah yang diinginkan.'
      ].join('\n\n'),
      followups: [],
      action: null
    }
  }
  const after = product.stockQty + delta
  const verb = delta > 0 ? 'bertambah' : 'berkurang'
  const gap = product.minStockThreshold - after
  const safety =
    gap > 0
      ? `Setelah perubahan, stok masih di bawah batas aman (${formatNumberId(product.minStockThreshold)} ${unit}). Sebaiknya kamu juga membeli bahan ini.`
      : `Setelah perubahan, stok sudah di atas batas aman (${formatNumberId(product.minStockThreshold)} ${unit}).`
  return {
    reply: [
      `Aku sudah menyiapkan perubahan stok ${product.name}.`,
      `Stok sekarang ${formatNumberId(product.stockQty)} ${unit}, akan ${verb} ${formatNumberId(Math.abs(delta))} ${unit} menjadi ${formatNumberId(after)} ${unit}. ${safety}`,
      'Perubahan ini belum berlaku. Periksa kartu di bawah, lalu tekan Setujui jika angkanya sudah benar, atau Tolak jika ingin membatalkan. Setelah disetujui, stok langsung berubah dan tercatat di riwayat stok.'
    ].join('\n\n'),
    followups: [],
    action: { kind: 'adjust_stock', productName: product.name, qtyDelta: delta }
  }
}

export function inferInventoryIntent(
  message: string,
  ctx: ChatStoreContext,
  recent: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
): InventoryIntent | null {
  if (QUESTION_PATTERN.test(message) || message.trim().endsWith('?')) return null
  if (CUSTOMER_PATTERN.test(message)) return null
  const wantsPurchase = PURCHASE_PATTERN.test(message)
  if (!wantsPurchase && !STOCK_PATTERN.test(message)) return null
  const preferRaw = /\b(bahan|baku)\b/i.test(message)
  const found = findMention(message, ctx.products, recent, preferRaw)
  if (found.kind === 'none') return null
  if (found.kind === 'ambiguous') return ambiguousReply(found.candidates)
  const qty = extractQty(message)
  if (wantsPurchase) return buildPurchaseIntent(message, ctx, found.product, qty)
  if (qty === null) {
    return {
      reply: [
        `Berapa ${PRODUCT_UNIT_LABELS[found.product.unit]} ${found.product.name} yang mau ditambahkan?`,
        `Stok sekarang ${formatNumberId(found.product.stockQty)} ${PRODUCT_UNIT_LABELS[found.product.unit]}, batas aman ${formatNumberId(found.product.minStockThreshold)}. Contoh: "tambah stok ${found.product.name} 20".`
      ].join('\n\n'),
      followups: [],
      action: null
    }
  }
  return buildStockIntent(message, found.product, qty)
}

function isStockOnlyBatch(action: ParsedChatAction): boolean {
  if (action.kind !== 'catalog_batch') return false
  return !(
    action.addMenus?.length ||
    action.addIngredients?.length ||
    action.archives?.length ||
    action.deletes?.length
  )
}

export function mergeInventoryIntent(
  parsed: ParsedChatReply,
  message: string,
  ctx: ChatStoreContext,
  recent: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
): ParsedChatReply {
  if (parsed.followups.some(isChatQuestion)) return parsed
  const llm = parsed.action
  const overridable =
    !llm ||
    llm.kind === 'adjust_stock' ||
    llm.kind === 'create_purchase_order' ||
    isStockOnlyBatch(llm)
  if (!overridable) return parsed
  const inferred = inferInventoryIntent(message, ctx, recent)
  if (!inferred) return parsed
  return {
    ...parsed,
    reply: inferred.reply,
    followups: inferred.followups,
    action: inferred.action,
    actionError: null
  }
}
