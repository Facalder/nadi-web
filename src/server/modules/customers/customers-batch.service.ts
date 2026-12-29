import 'server-only'
import {
  bumpModuleCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { BatchActionResult, CustomerBatchActionInput } from '@/shared/batch-schemas'
import { executeCustomersBatch } from './customers-batch.repository'

export async function runCustomersBatchAction(
  actor: AuthActor,
  input: CustomerBatchActionInput,
  bindings: RuntimeBindings
): Promise<BatchActionResult> {
  const ws = requireActiveWorkspace(actor)
  const now = new Date()
  const purgeAfter = computeTrashPurgeDate(now)
  const result = await executeCustomersBatch(
    requireDb(bindings),
    { workspaceId: ws.workspaceId, actorId: actor.userId, actorRole: ws.roleSlug, now, purgeAfter },
    input
  )
  await bumpModuleCache(`customers:${ws.workspaceId}`, bindings)
  return result
}
