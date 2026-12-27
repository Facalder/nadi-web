import 'server-only'
import { ConflictError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { describeShortages, type StockShortage } from '@/shared/pos-stock'
import { findStockShortages } from './pos-checkout-plan'
import { checkoutPosTransactionBatch } from './pos-mutations'
import { loadCheckoutOptionGroups } from './pos-option-queries'
import { loadCheckoutContext } from './pos-queries'
import { findShiftById } from './pos-shift-queries'
import type { PosCheckoutItemInput } from './pos.types'

async function loadStockShortages(
  db: AppDatabase,
  workspaceId: string,
  lines: PosCheckoutItemInput[]
): Promise<StockShortage[]> {
  const productIds = Array.from(new Set(lines.map((line) => line.productId)))
  const [ctx, optionGroups] = await Promise.all([
    loadCheckoutContext(db, { workspaceId, productIds }),
    loadCheckoutOptionGroups(db, workspaceId, productIds)
  ])
  return findStockShortages({ ...ctx, optionGroups }, lines)
}

export async function checkWorkspaceCheckoutStock(
  actor: AuthActor,
  input: { items: PosCheckoutItemInput[] },
  bindings: RuntimeBindings
): Promise<{ shortages: StockShortage[] }> {
  const { workspaceId } = requireActiveWorkspace(actor)
  return { shortages: await loadStockShortages(requireDb(bindings), workspaceId, input.items) }
}

export async function commitCheckout(
  db: AppDatabase,
  lines: PosCheckoutItemInput[],
  params: Parameters<typeof checkoutPosTransactionBatch>[1]
): Promise<void> {
  try {
    await checkoutPosTransactionBatch(db, params)
  } catch (error) {
    if (params.shiftId) {
      const shift = await findShiftById(db, params.workspaceId, params.shiftId)
      if (shift?.status !== 'open') {
        throw new ConflictError('Shift kasir tidak ditemukan atau sudah ditutup', 'SHIFT_NOT_OPEN')
      }
    }
    const shortages = await loadStockShortages(db, params.workspaceId, lines)
    if (shortages.length > 0) {
      throw new ConflictError(describeShortages(shortages), 'INSUFFICIENT_STOCK')
    }
    throw error
  }
}
