import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { findProductById } from './catalog-product-queries'
import { adjustProductStockBatch } from './catalog-stock-mutations'
import { listStockMovementsCursor } from './catalog-stock-queries'
import { getWorkspaceProduct } from './catalog.service'
import type {
  AdjustStockInput,
  ListCursorQuery,
  ProductDto,
  StockMovementDto
} from './catalog.types'

export async function listWorkspaceStockMovements(
  actor: AuthActor,
  productId: string,
  query: ListCursorQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<StockMovementDto>> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!(await findProductById(db, workspaceId, productId))) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listStockMovementsCursor(db, {
    workspaceId,
    productId,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }))
  }
}

function assertStockCovers(product: { name: string; stockQty: number }, qtyDelta: number): void {
  if (qtyDelta < 0 && product.stockQty + qtyDelta < 0) {
    throw new ConflictError(
      `Stok ${product.name} tinggal ${Math.max(0, product.stockQty)}. Pengurangan tidak boleh melebihi sisa.`,
      'INSUFFICIENT_STOCK'
    )
  }
}

export async function adjustWorkspaceProductStock(
  actor: AuthActor,
  productId: string,
  input: AdjustStockInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProductDto> {
  const workspace = requireActiveWorkspace(actor)
  if (input.qtyDelta === 0) {
    throw new BadRequestError('Perubahan stok tidak boleh bernilai 0')
  }
  const db = requireDb(bindings)
  const existing = await findProductById(db, workspace.workspaceId, productId)
  if (!existing) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  assertStockCovers(existing, input.qtyDelta)

  try {
    await adjustProductStockBatch(db, {
      productId,
      workspaceId: workspace.workspaceId,
      qtyDelta: input.qtyDelta,
      qtyAfter: existing.stockQty + input.qtyDelta,
      note: input.reason?.trim() || null,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now: new Date()
    })
  } catch (error) {
    const latest = await findProductById(db, workspace.workspaceId, productId)
    if (latest) assertStockCovers(latest, input.qtyDelta)
    throw error
  }
  await bumpModuleCache('catalog', bindings)
  return getWorkspaceProduct(actor, productId, bindings)
}
