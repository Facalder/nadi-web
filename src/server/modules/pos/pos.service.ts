import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  buildLikePattern,
  bumpModuleCache,
  decodeTimestampCursor,
  formatBusinessDate,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { hasPermission } from '@/shared/permissions'
import { buildCheckoutPlan, groupTxItems, mapTransactionDto } from './pos-mappers'
import { checkoutPosTransactionBatch } from './pos-mutations'
import { emitCheckoutNotifications } from './pos-notifications'
import {
  findTransactionById,
  findTransactionByIdempotencyKey,
  findWorkspaceTimezone,
  listTransactionItemsForOrders,
  listTransactionsCursor,
  listTxStockMovements,
  loadCheckoutContext
} from './pos-queries'
import { findOpenShiftForActor, findShiftById } from './pos-shift-queries'
import { voidPosTransactionBatch } from './pos-void-mutations'
import type {
  ListTransactionsQuery,
  PosCheckoutInput,
  PosTransactionDto,
  VoidTransactionInput
} from './pos.types'

async function markLowStockDirtyFlag(
  workspaceId: string,
  bindings: RuntimeBindings
): Promise<void> {
  try {
    await getCacheStore(bindings.CACHE_KV, bindings).set(
      `ai:dirty:${workspaceId}`,
      { lowStock: true, at: Date.now() },
      3600
    )
  } catch (error) {
    getLogger().warn({ err: error, workspaceId }, 'Gagal menulis flag ai:dirty')
  }
}

export async function listWorkspaceTransactions(
  actor: AuthActor,
  query: ListTransactionsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<PosTransactionDto>> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listTransactionsCursor(db, {
    workspaceId: workspace.workspaceId,
    likePattern: buildLikePattern(query.q),
    status: query.status,
    fulfillmentStatus: query.fulfillmentStatus,
    shiftId: query.shiftId,
    cursorTransactedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.transactedAt, id: row.id }))
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(
      db,
      workspace.workspaceId,
      page.items.map((item) => item.id)
    )
  )
  return {
    ...page,
    items: page.items.map((row) => mapTransactionDto(row, itemMap.get(row.id) ?? []))
  }
}

export async function getWorkspaceTransaction(
  actor: AuthActor,
  txId: string,
  bindings: RuntimeBindings
): Promise<PosTransactionDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const row = await findTransactionById(db, workspace.workspaceId, txId)
  if (!row) {
    throw new NotFoundError('Transaksi POS tidak ditemukan')
  }
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(db, workspace.workspaceId, [txId])
  )
  return mapTransactionDto(row, itemMap.get(txId) ?? [])
}

export async function checkoutPosTransaction(
  actor: AuthActor,
  input: PosCheckoutInput,
  bindings: RuntimeBindings
): Promise<{ transaction: PosTransactionDto; idempotentReplay: boolean }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const idempotencyKey = input.idempotencyKey?.trim() || crypto.randomUUID()
  const existingTx = await findTransactionByIdempotencyKey(
    db,
    workspace.workspaceId,
    idempotencyKey
  )
  if (existingTx) {
    const itemMap = groupTxItems(
      await listTransactionItemsForOrders(db, workspace.workspaceId, [existingTx.id])
    )
    return {
      transaction: mapTransactionDto(existingTx, itemMap.get(existingTx.id) ?? []),
      idempotentReplay: true
    }
  }

  let resolvedShiftId: string | null = input.shiftId ?? null
  if (resolvedShiftId) {
    const shift = await findShiftById(db, workspace.workspaceId, resolvedShiftId)
    if (!shift || shift.status !== 'open') {
      throw new ConflictError('Shift kasir tidak ditemukan atau sudah ditutup', 'SHIFT_NOT_OPEN')
    }
    const canUseOtherShift =
      hasPermission(workspace.effectivePermissions, 'pos:void') ||
      hasPermission(workspace.effectivePermissions, 'cashflow:manage')
    if (shift.openedBy !== actor.userId && !canUseOtherShift) {
      throw new ForbiddenError(
        'Anda tidak dapat menggunakan shift milik kasir lain',
        'SHIFT_OWNERSHIP_REQUIRED'
      )
    }
  } else {
    const openShift = await findOpenShiftForActor(db, workspace.workspaceId, actor.userId)
    resolvedShiftId = openShift?.id ?? null
  }

  const cartQtyMap = new Map<string, number>()
  for (const item of input.items) {
    cartQtyMap.set(item.productId, (cartQtyMap.get(item.productId) ?? 0) + item.qty)
  }
  const ctx = await loadCheckoutContext(db, {
    workspaceId: workspace.workspaceId,
    productIds: Array.from(cartQtyMap.keys()),
    promoId: input.promoId,
    customerId: input.customerId
  })
  if (input.customerId && !ctx.customerExists) {
    throw new NotFoundError('Pelanggan tidak ditemukan')
  }
  if (input.promoId && !ctx.promo) {
    throw new NotFoundError('Promo tidak ditemukan')
  }

  const now = new Date()
  const plan = buildCheckoutPlan({
    ctx,
    cartQtyMap,
    amountPaidIdr: input.amountPaidIdr,
    now
  })
  const txId = crypto.randomUUID()
  const receiptNo = `STR-${formatBusinessDate(now, ctx.timezone).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`

  await checkoutPosTransactionBatch(db, {
    txId,
    workspaceId: workspace.workspaceId,
    shiftId: resolvedShiftId,
    receiptNo,
    cashierId: actor.userId,
    customerId: input.customerId ?? null,
    appliedPromoId: input.promoId ?? null,
    orderType: input.orderType ?? 'retail',
    fulfillmentStatus: plan.requiresKitchen ? 'queued' : 'completed',
    paymentMethod: input.paymentMethod,
    subtotalIdr: plan.subtotalIdr,
    discountIdr: plan.discountIdr,
    totalIdr: plan.totalIdr,
    amountPaidIdr: input.amountPaidIdr,
    changeIdr: input.amountPaidIdr - plan.totalIdr,
    idempotencyKey,
    notes: input.notes?.trim() || null,
    businessDate: formatBusinessDate(now, ctx.timezone),
    items: plan.items,
    stockDeductions: plan.stockDeductions,
    now
  })

  const hasLowStock = plan.stockDeductions.some((d) => d.isLow)
  if (hasLowStock) {
    await markLowStockDirtyFlag(workspace.workspaceId, bindings)
  }
  await Promise.all([
    bumpModuleCache('pos', bindings),
    bumpModuleCache('catalog', bindings),
    emitCheckoutNotifications(
      {
        workspaceId: workspace.workspaceId,
        txId,
        receiptNo,
        kitchenItemCount: plan.requiresKitchen ? plan.items.length : 0,
        hasLowStock
      },
      bindings
    )
  ])
  return {
    transaction: await getWorkspaceTransaction(actor, txId, bindings),
    idempotentReplay: false
  }
}

export async function voidWorkspaceTransaction(
  actor: AuthActor,
  txId: string,
  input: VoidTransactionInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PosTransactionDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const tx = await findTransactionById(db, workspace.workspaceId, txId)
  if (!tx) {
    throw new NotFoundError('Transaksi POS tidak ditemukan')
  }
  if (tx.status === 'voided') {
    throw new ConflictError('Transaksi sudah dibatalkan sebelumnya', 'ALREADY_VOIDED')
  }
  const [itemMap, movements, timezone] = await Promise.all([
    listTransactionItemsForOrders(db, workspace.workspaceId, [txId]).then(groupTxItems),
    listTxStockMovements(db, workspace.workspaceId, txId),
    findWorkspaceTimezone(db, workspace.workspaceId)
  ])
  const items = itemMap.get(txId) ?? []
  const stockReversals = movements
    .filter((m) => m.qtyDelta < 0)
    .map((m) => ({
      productId: m.productId,
      restoreQty: Math.abs(m.qtyDelta),
      qtyAfter: m.currentStockQty + Math.abs(m.qtyDelta)
    }))

  await voidPosTransactionBatch(db, {
    txId,
    workspaceId: workspace.workspaceId,
    customerId: tx.customerId,
    totalIdr: tx.totalIdr,
    businessDate: formatBusinessDate(tx.transactedAt, timezone),
    reason: input.reason.trim(),
    items,
    stockReversals,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await Promise.all([bumpModuleCache('pos', bindings), bumpModuleCache('catalog', bindings)])
  return getWorkspaceTransaction(actor, txId, bindings)
}
