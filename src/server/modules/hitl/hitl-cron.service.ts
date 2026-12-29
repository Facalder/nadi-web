import 'server-only'
import { NotFoundError, UnauthorizedError } from '@/server/api/errors'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { deliverDueBroadcastsSafe } from '@/server/modules/broadcasts/broadcasts-delivery.service'
import { runDueWorkflowsForCron } from '@/server/modules/chat/chat-workflow-runner'
import { runAdminWatchSafe } from '@/server/modules/monitoring/monitoring-watch.service'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import {
  purgeTelemetryRetentionSafe,
  recordCronRunSafe
} from '@/server/modules/platform/platform-telemetry.service'
import { purgeExpiredTrashInScope } from '@/server/modules/trash/trash.service'
import type { AiAgentTriggerType } from '@/shared/enums'
import { computeNextScanDate } from '@/shared/scan-schedule'
import { expireProposalsBatch, rescheduleWorkspaceScan } from './hitl-mutations'
import { findDueCronWorkspaces, findExpiredPendingProposals } from './hitl-scan-queries'
import { runWorkspaceScanCore } from './hitl-scanner'
import type { HitlServiceDeps, ScheduledCronResultDto } from './hitl.types'

async function digest(value: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(value)
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
}

export async function assertCronSecret(
  authorization: string | undefined,
  bindings: RuntimeBindings
): Promise<void> {
  const env = getServerEnv(bindings as unknown as Record<string, unknown>)
  const expected = env.CRON_SECRET.trim()
  if (!expected) {
    throw new NotFoundError('Endpoint API tidak ditemukan')
  }
  const given = authorization?.startsWith('Bearer ') ? authorization.slice(7) : ''
  const [left, right] = await Promise.all([digest(given), digest(expected)])
  const difference = left.reduce((total, byte, index) => total | (byte ^ right[index]), 0)
  if (difference !== 0) {
    throw new UnauthorizedError('Rahasia jadwal tidak cocok')
  }
}

export async function runAutoWorkspaceScanSafe(
  workspaceId: string,
  bindings: RuntimeBindings,
  options: {
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    actorRole: string | null
    requestId?: string
  }
): Promise<void> {
  try {
    await runWorkspaceScanCore(requireDb(bindings), bindings, {
      workspaceId,
      triggerType: options.triggerType,
      reportPeriod: 'daily',
      triggeredBy: options.triggeredBy,
      actorRole: options.actorRole,
      force: false,
      throwOnBlocked: false,
      requestId: options.requestId
    })
  } catch (error) {
    getLogger().warn(
      { err: error, workspaceId, triggerType: options.triggerType },
      'Screening otomatis asisten gagal'
    )
  }
}

async function executeCronBody(
  cronExpression: string,
  bindings: RuntimeBindings,
  now: Date,
  deps?: HitlServiceDeps
): Promise<ScheduledCronResultDto> {
  const db = requireDb(bindings)
  const expiredRows = await findExpiredPendingProposals(db, now, 500)
  const expiredIds = expiredRows.map((row) => row.id)
  if (expiredIds.length > 0) {
    await expireProposalsBatch(db, expiredIds, now)
  }

  const dueWorkspaces = await findDueCronWorkspaces(db, now, 25)
  let workspacesScannedCount = 0
  let workspacesSkippedCount = 0
  let workspacesFailedCount = 0

  for (const item of dueWorkspaces) {
    const scheduled = !item.nextScheduledScanAt || item.nextScheduledScanAt <= now
    const triggerType = scheduled ? 'scheduled_daily' : 'proactive_scan'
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
      } else {
        workspacesSkippedCount += 1
      }
    } catch (error) {
      workspacesFailedCount += 1
      getLogger().warn(
        { err: error, workspaceId: item.workspaceId, cronExpression },
        'Pemindaian cron workspace gagal'
      )
      const retryAt = computeNextScanDate(item, now)
      await rescheduleWorkspaceScan(db, item.workspaceId, retryAt, now)
    }
  }

  await runDueWorkflowsForCron(db, bindings, now)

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
    await purgeTelemetryRetentionSafe(bindings, now)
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

export async function handleScheduledCron(
  cronExpression: string,
  bindings: RuntimeBindings,
  now = new Date(),
  deps?: HitlServiceDeps
): Promise<ScheduledCronResultDto> {
  const startedAt = new Date()
  await deliverDueBroadcastsSafe(bindings, now)
  const controls = await getEffectivePlatformControls(bindings, now)
  if (controls.maintenanceMode !== 'normal') {
    const completedAt = new Date()
    await recordCronRunSafe(bindings, {
      cronExpression,
      status: 'skipped_maintenance',
      durationMs: completedAt.getTime() - startedAt.getTime(),
      startedAt,
      completedAt
    })
    await runAdminWatchSafe(bindings, now)
    return {
      cron: cronExpression,
      expiredProposalsCount: 0,
      workspacesDueCount: 0,
      workspacesScannedCount: 0,
      workspacesSkippedCount: 0,
      workspacesFailedCount: 0,
      trashPurgedCount: 0
    }
  }

  try {
    const result = await executeCronBody(cronExpression, bindings, now, deps)
    const completedAt = new Date()
    await recordCronRunSafe(bindings, {
      cronExpression,
      status: 'completed',
      durationMs: completedAt.getTime() - startedAt.getTime(),
      expiredProposalsCount: result.expiredProposalsCount,
      workspacesDueCount: result.workspacesDueCount,
      workspacesScannedCount: result.workspacesScannedCount,
      workspacesSkippedCount: result.workspacesSkippedCount,
      workspacesFailedCount: result.workspacesFailedCount,
      trashPurgedCount: result.trashPurgedCount,
      startedAt,
      completedAt
    })
    await runAdminWatchSafe(bindings, now)
    return result
  } catch (error) {
    const completedAt = new Date()
    const errorCode =
      error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
        ? error.code
        : 'CRON_EXECUTION_ERROR'
    await recordCronRunSafe(bindings, {
      cronExpression,
      status: 'failed',
      durationMs: completedAt.getTime() - startedAt.getTime(),
      errorCode,
      startedAt,
      completedAt
    })
    await runAdminWatchSafe(bindings, now)
    throw error
  }
}
