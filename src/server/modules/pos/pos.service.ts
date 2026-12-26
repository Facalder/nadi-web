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
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { hasPermission } from '@/shared/permissions'
import { buildCheckoutPlan } from './pos-checkout-plan'
import { groupTxItems, mapTransactionDto } from './pos-mappers'
import { commitCheckout } from './pos-stock.service'
import { emitCheckoutNotifications } from './pos-notifications'
import { loadCheckoutOptionGroups } from './pos-option-queries'
import {
  findTransactionById,
  findTransactionByIdempotencyKey,
  findWorkspaceTimezone,
  listTransactionItemsForOrders,
  listTransactionsCursor,
  loadCheckoutContext
} from './pos-queries'
import { findNextQueueNumber, findOpenShiftForActor, findShiftById } from './pos-shift-queries'
import { listTxStockMovements, voidPosTransactionBatch } from './pos-void-mutations'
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
    items: page.items.map((row) =>
      mapTransactionDto(row, itemMap.get(row.id) ?? [], workspace.effectivePermissions)
    )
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
  if (!row) throw new NotFoundError('Transaksi POS tidak ditemukan')
  const itemMap = groupTxItems(
    await listTransactionItemsForOrders(db, workspace.workspaceId, [txId])
  )
  return mapTransactionDto(row, itemMap.get(txId) ?? [], workspace.effectivePermissions)
}

async function resolveCheckoutShiftId(
  db: AppDatabase,
  actor: AuthActor,
  shiftId: string | null | undefined
): Promise<string | null> {
  const { workspaceId, effectivePermissions } = requireActiveWorkspace(actor)
  if (!shiftId) {
    return (await findOpenShiftForActor(db, workspaceId, actor.userId))?.id ?? null
  }
  const shift = await findShiftById(db, workspaceId, shiftId)
  if (!shift || shift.status !== 'open') {
    throw new ConflictError('Shift kasir tidak ditemukan atau sudah ditutup', 'SHIFT_NOT_OPEN')
  }
  const canUseOtherShift =
    hasPermission(effectivePermissions, 'pos:void') ||
    hasPermission(effectivePermissions, 'cashflow:manage')
  if (shift.openedBy !== actor.userId && !canUseOtherShift) {
    throw new ForbiddenError(
      'Kamu tidak dapat menggunakan shift milik kasir lain',
      'SHIFT_OWNERSHIP_REQUIRED'
    )
  }
  return shift.id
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
      transaction: mapTransactionDto(
        existingTx,
        itemMap.get(existingTx.id) ?? [],
        workspace.effectivePermissions
      ),
      idempotentReplay: true
    }
  }

  const resolvedShiftId = await resolveCheckoutShiftId(db, actor, input.shiftId)
  if (input.paymentMethod === 'cash' && !resolvedShiftId) {
    throw new ConflictError(
      'Buka shift kasir terlebih dahulu sebelum menerima pembayaran tunai',
      'SHIFT_REQUIRED_FOR_CASH'
    )
  }
  const productIds = Array.from(new Set(input.items.map((item) => item.productId)))
  const [ctx, optionGroups] = await Promise.all([
    loadCheckoutContext(db, {
      workspaceId: workspace.workspaceId,
      productIds,
      promoId: input.promoId,
      customerId: input.customerId
    }),
    loadCheckoutOptionGroups(db, workspace.workspaceId, productIds)
  ])
  if (input.customerId && !ctx.customerExists) throw new NotFoundError('Pelanggan tidak ditemukan')
  if (input.promoId && !ctx.promo) throw new NotFoundError('Promo tidak ditemukan')

  const now = new Date()
  const orderType = input.orderType ?? 'takeaway'
  const plan = buildCheckoutPlan({
    ctx: { ...ctx, optionGroups },
    lines: input.items,
    orderType,
    amountPaidIdr: input.amountPaidIdr,
    now
  })
  const txId = crypto.randomUUID()
  const businessDate = formatBusinessDate(now, ctx.timezone)
  const queueNumber = await findNextQueueNumber(db, workspace.workspaceId, businessDate)
  const receiptNo = `STR-${businessDate.replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
  const customerNameSnapshot = ctx.customerName ?? (input.customerName?.trim() || null)
  const paymentReference =
    input.paymentMethod === 'cash' ? null : input.paymentReference?.trim() || null

  await commitCheckout(db, input.items, {
    txId,
    workspaceId: workspace.workspaceId,
    shiftId: resolvedShiftId,
    receiptNo,
    queueNumber,
    cashierId: actor.userId,
    customerId: input.customerId ?? null,
    customerNameSnapshot,
    appliedPromoId: input.promoId ?? null,
    orderType,
    tableLabel:
      orderType === 'dine_in' ? input.tableLabel?.replace(/^meja\s+/i, '').trim() || null : null,
    fulfillmentStatus: plan.requiresKitchen ? 'queued' : 'completed',
    paymentMethod: input.paymentMethod,
    paymentReference,
    subtotalIdr: plan.subtotalIdr,
    discountIdr: plan.discountIdr,
    serviceIdr: plan.serviceIdr,
    taxIdr: plan.taxIdr,
    totalIdr: plan.totalIdr,
    amountPaidIdr: input.amountPaidIdr,
    changeIdr: input.amountPaidIdr - plan.totalIdr,
    idempotencyKey,
    notes: input.notes?.trim() || null,
    businessDate,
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
  if (!tx) throw new NotFoundError('Transaksi POS tidak ditemukan')
  if (tx.status === 'voided') {
    throw new ConflictError('Transaksi sudah dibatalkan sebelumnya', 'ALREADY_VOIDED')
  }
  const [itemMap, movements, timezone] = await Promise.all([
    listTransactionItemsForOrders(db, workspace.workspaceId, [txId]).then(groupTxItems),
    listTxStockMovements(db, workspace.workspaceId, txId),
    findWorkspaceTimezone(db, workspace.workspaceId)
  ])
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
    items: itemMap.get(txId) ?? [],
    stockReversals,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  }).catch(async (error: unknown) => {
    const current = await findTransactionById(db, workspace.workspaceId, txId)
    if (current?.status !== 'voided') throw error
    throw new ConflictError('Transaksi sudah dibatalkan sebelumnya', 'ALREADY_VOIDED')
  })
  await Promise.all([bumpModuleCache('pos', bindings), bumpModuleCache('catalog', bindings)])
  return getWorkspaceTransaction(actor, txId, bindings)
}
