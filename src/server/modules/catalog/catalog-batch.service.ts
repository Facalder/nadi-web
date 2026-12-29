import 'server-only'
import {
  bumpModuleCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type {
  BatchActionResult,
  ProductBatchActionInput,
  PromoBatchActionInput,
  SupplierBatchActionInput
} from '@/shared/batch-schemas'
import {
  executeProductsBatch,
  executePromosBatch,
  executeSuppliersBatch
} from './catalog-batch.repository'

function buildBatchCtx(actor: AuthActor) {
  const ws = requireActiveWorkspace(actor)
  const now = new Date()
  const purgeAfter = computeTrashPurgeDate(now)
  return {
    workspaceId: ws.workspaceId,
    actorId: actor.userId,
    actorRole: ws.roleSlug,
    now,
    purgeAfter
  }
}

export async function runProductsBatchAction(
  actor: AuthActor,
  input: ProductBatchActionInput,
  bindings: RuntimeBindings
): Promise<BatchActionResult> {
  const ctx = buildBatchCtx(actor)
  const result = await executeProductsBatch(requireDb(bindings), ctx, input)
  await bumpModuleCache(`catalog:${ctx.workspaceId}`, bindings)
  return result
}

export async function runPromosBatchAction(
  actor: AuthActor,
  input: PromoBatchActionInput,
  bindings: RuntimeBindings
): Promise<BatchActionResult> {
  const ctx = buildBatchCtx(actor)
  const result = await executePromosBatch(requireDb(bindings), ctx, input)
  await bumpModuleCache(`catalog:${ctx.workspaceId}`, bindings)
  return result
}

export async function runSuppliersBatchAction(
  actor: AuthActor,
  input: SupplierBatchActionInput,
  bindings: RuntimeBindings
): Promise<BatchActionResult> {
  const ctx = buildBatchCtx(actor)
  const result = await executeSuppliersBatch(requireDb(bindings), ctx, input)
  await bumpModuleCache(`catalog:${ctx.workspaceId}`, bindings)
  return result
}
