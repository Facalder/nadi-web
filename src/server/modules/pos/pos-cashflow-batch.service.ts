import 'server-only'
import {
  bumpModuleCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { BatchActionResult, CashflowBatchActionInput } from '@/shared/batch-schemas'
import { executeCashflowBatch } from './pos-cashflow-batch.repository'

export async function runCashflowBatchAction(
  actor: AuthActor,
  input: CashflowBatchActionInput,
  bindings: RuntimeBindings
): Promise<BatchActionResult> {
  const ws = requireActiveWorkspace(actor)
  const now = new Date()
  const purgeAfter = computeTrashPurgeDate(now)
  const result = await executeCashflowBatch(
    requireDb(bindings),
    { workspaceId: ws.workspaceId, actorId: actor.userId, actorRole: ws.roleSlug, now, purgeAfter },
    input
  )
  await bumpModuleCache(`pos:${ws.workspaceId}`, bindings)
  return result
}
