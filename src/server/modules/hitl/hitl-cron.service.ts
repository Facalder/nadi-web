import 'server-only'
import { bumpModuleCache, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import { purgeExpiredTrashInScope } from '@/server/modules/trash/trash.service'
import type { AiAgentTriggerType } from '@/shared/enums'
import { expireProposalsBatch } from './hitl-mutations'
import { findDueCronWorkspaces, findExpiredPendingProposals } from './hitl-scan-queries'
import { runWorkspaceScanCore } from './hitl-scanner'
import type { HitlServiceDeps, ScheduledCronResultDto } from './hitl.types'

function resolveCronTriggerType(cronExpression: string): AiAgentTriggerType {
  if (cronExpression.includes('*/6')) {
    return 'proactive_scan'
  }
  return 'scheduled_daily'
}

export async function handleScheduledCron(
  cronExpression: string,
  bindings: RuntimeBindings,
  now = new Date(),
  deps?: HitlServiceDeps
): Promise<ScheduledCronResultDto> {
  const db = requireDb(bindings)
  const expiredRows = await findExpiredPendingProposals(db, now, 100)
  const expiredIds = expiredRows.map((row) => row.id)
  if (expiredIds.length > 0) {
    await expireProposalsBatch(db, expiredIds, now)
    await bumpModuleCache('hitl', bindings)
  }

  const dueWorkspaces = await findDueCronWorkspaces(db, now, 25)
  const triggerType = resolveCronTriggerType(cronExpression)
  let workspacesScannedCount = 0
  let workspacesSkippedCount = 0
  let workspacesFailedCount = 0

  for (const item of dueWorkspaces) {
    try {
      const scanResult = await runWorkspaceScanCore(
        db,
        bindings,
        {
          workspaceId: item.workspaceId,
          triggerType,
          reportPeriod: triggerType === 'scheduled_daily' ? 'daily' : 'realtime_warning',
          triggeredBy: null,
          actorRole: 'system_cron',
          force: false,
          throwOnBlocked: false,
          now
        },
        deps
      )
      if (scanResult.run.status === 'completed') {
        workspacesScannedCount += 1
      } else if (scanResult.run.status === 'failed') {
        workspacesFailedCount += 1
      } else {
        workspacesSkippedCount += 1
      }
    } catch (error) {
      workspacesFailedCount += 1
      getLogger().warn(
        { err: error, workspaceId: item.workspaceId, cronExpression },
        'Pemindaian cron workspace gagal'
      )
    }
  }

  let trashPurgedCount = 0
  if (cronExpression === '0 18 * * *' || cronExpression === 'daily_cleanup') {
    const trashResult = await purgeExpiredTrashInScope(db, {
      r2Bucket: bindings.R2_BUCKET,
      actorId: null,
      actorRole: 'system_cron',
      now,
      limit: 50
    })
    trashPurgedCount = trashResult.purgedCount
  }

  return {
    cron: cronExpression,
    expiredProposalsCount: expiredIds.length,
    workspacesDueCount: dueWorkspaces.length,
    workspacesScannedCount,
    workspacesSkippedCount,
    workspacesFailedCount,
    trashPurgedCount
  }
}
