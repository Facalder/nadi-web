import 'server-only'
import { bumpModuleCache, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { BatchActionResult, CustomerBatchActionInput } from '@/shared/batch-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import { executeCustomersBatch } from './customers-batch.repository'

export async function runCustomersBatchAction(
  actor: AuthActor,
  input: CustomerBatchActionInput,
  bindings: RuntimeBindings
): Promise<BatchActionResult> {
  const ws = requireActiveWorkspace(actor)
  const now = new Date()
  const purgeAfter = new Date(now.getTime() + APP_CONSTANTS.TRASH_RETENTION_DAYS * 86_400_000)
  const result = await executeCustomersBatch(
    requireDb(bindings),
    { workspaceId: ws.workspaceId, actorId: actor.userId, actorRole: ws.roleSlug, now, purgeAfter },
    input
  )
  await bumpModuleCache(`customers:${ws.workspaceId}`, bindings)
  return result
}
