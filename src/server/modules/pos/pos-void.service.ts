import 'server-only'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import { formatBusinessDate, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { groupTxItems } from './pos-mappers'
import {
  findTransactionById,
  findWorkspaceTimezone,
  listTransactionItemsForOrders
} from './pos-queries'
import { findOpenShiftForActor, findShiftById } from './pos-shift-queries'
import { listTxStockMovements, voidPosTransactionBatch } from './pos-void-mutations'
import { getWorkspaceTransaction } from './pos.service'
import type { PosTransactionDto, VoidTransactionInput } from './pos.types'

type RefundPlan = {
  refundShiftId: string | null
  guardShiftId: string | null
  outsideDrawer: boolean
}

const NO_DRAWER_CHANGE: RefundPlan = {
  refundShiftId: null,
  guardShiftId: null,
  outsideDrawer: false
}

async function planCashRefund(
  db: AppDatabase,
  actor: AuthActor,
  tx: { paymentMethod: string; shiftId: string | null },
  refundOutsideDrawer: boolean
): Promise<RefundPlan> {
  if (tx.paymentMethod !== 'cash' || !tx.shiftId) return NO_DRAWER_CHANGE
  const { workspaceId } = requireActiveWorkspace(actor)
  const origin = await findShiftById(db, workspaceId, tx.shiftId)
  if (origin?.status === 'open') return { ...NO_DRAWER_CHANGE, guardShiftId: origin.id }
  const current = await findOpenShiftForActor(db, workspaceId, actor.userId)
  if (current) return { refundShiftId: current.id, guardShiftId: current.id, outsideDrawer: false }
  if (!refundOutsideDrawer) {
    throw new ConflictError(
      'Shift penjualan ini sudah ditutup dan kamu belum membuka shift. Buka shift dulu, atau centang "Uang dikembalikan di luar laci".',
      'REFUND_CONFIRMATION_REQUIRED'
    )
  }
  return { ...NO_DRAWER_CHANGE, outsideDrawer: true }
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
  const refund = await planCashRefund(db, actor, tx, input.refundOutsideDrawer === true)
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
    ...refund,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  }).catch(async (error: unknown) => {
    const current = await findTransactionById(db, workspace.workspaceId, txId)
    if (current?.status === 'voided') {
      throw new ConflictError('Transaksi sudah dibatalkan sebelumnya', 'ALREADY_VOIDED')
    }
    if (refund.guardShiftId) {
      const shift = await findShiftById(db, workspace.workspaceId, refund.guardShiftId)
      if (shift?.status !== 'open') {
        throw new ConflictError('Shift kasir baru saja ditutup. Coba lagi.', 'SHIFT_NOT_OPEN')
      }
    }
    throw error
  })
  return getWorkspaceTransaction(actor, txId, bindings)
}
