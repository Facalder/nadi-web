import 'server-only'
import { bumpModuleCache, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type {
  BatchActionResult,
  ProductBatchActionInput,
  PromoBatchActionInput,
  SupplierBatchActionInput
} from '@/shared/batch-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  executeProductsBatch,
  executePromosBatch,
  executeSuppliersBatch
} from './catalog-batch.repository'

function buildBatchCtx(actor: AuthActor) {
  const ws = requireActiveWorkspace(actor)
  const now = new Date()
  const purgeAfter = new Date(now.getTime() + APP_CONSTANTS.TRASH_RETENTION_DAYS * 86_400_000)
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
