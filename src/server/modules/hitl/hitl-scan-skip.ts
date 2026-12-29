import 'server-only'
import { and, desc, eq, gte } from 'drizzle-orm'
import { ConflictError } from '@/server/api/errors'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { aiAgentRuns } from '@/server/db/schema'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import type { AiAgentTriggerType, AiProposalStatus, AiReportPeriod } from '@/shared/enums'
import { computeNextScanDate } from '@/shared/scan-schedule'
import { persistSkippedOrHaltedRunBatch } from './hitl-mutations'
import { computeAutoSnoozeState } from './hitl-pii-redactor'
import { buildRunDto, hasAiDirtyFlag } from './hitl-scan-helpers'
import type { ScanResultDto } from './hitl.types'

export type SkipScanOptions = {
  workspaceId: string
  triggerType: AiAgentTriggerType
  reportPeriod?: AiReportPeriod
  triggeredBy: string | null
  actorRole: string | null
  force?: boolean
  background?: boolean
  throwOnBlocked?: boolean
  requestId?: string
  now?: Date
}

export type SkipPolicyInputs = {
  policy: {
    killSwitchActive: boolean
    autoRestockEnabled: boolean
    lastProactiveScanAt: Date | null
    lastDataMutatedAt: Date | null
    scanIntervalHours: number
    scanIntervalMinutes: number | null
  }
  recentProposals: ReadonlyArray<{ status: AiProposalStatus; decidedAt: Date | null }>
}

export async function findSkipReason(
  bindings: RuntimeBindings,
  inputs: SkipPolicyInputs,
  options: SkipScanOptions,
  now: Date
): Promise<'GLOBAL_AI_PAUSED' | 'KILL_SWITCH_ACTIVE' | 'AUTO_SNOOZED' | 'UNCHANGED' | null> {
  const controls = await getEffectivePlatformControls(bindings, now)
  if (controls.aiGlobalPaused) return 'GLOBAL_AI_PAUSED'
  if (inputs.policy.killSwitchActive) return 'KILL_SWITCH_ACTIVE'
  if (options.force) return null

  const lastActivityAt =
    inputs.recentProposals
      .map((proposal) => proposal.decidedAt)
      .filter((decidedAt): decidedAt is Date => decidedAt !== null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null
  const snoozed = computeAutoSnoozeState({
    triggerType: options.triggerType,
    recentProposalStatuses: inputs.recentProposals.map((proposal) => proposal.status),
    lastActivityAt,
    now
  })
  if (snoozed && !inputs.policy.autoRestockEnabled) return 'AUTO_SNOOZED'

  if (options.triggerType !== 'proactive_scan') return null
  const lastScanMs = inputs.policy.lastProactiveScanAt?.getTime() ?? 0
  const lastChangeMs = inputs.policy.lastDataMutatedAt?.getTime() ?? 0
  if (lastScanMs === 0 || lastChangeMs > lastScanMs) return null
  return (await hasAiDirtyFlag(bindings, options.workspaceId)) ? null : 'UNCHANGED'
}

export async function recordSkippedRun(
  db: AppDatabase,
  inputs: SkipPolicyInputs,
  options: SkipScanOptions,
  reason: NonNullable<Awaited<ReturnType<typeof findSkipReason>>>,
  run: { runId: string; now: Date }
): Promise<ScanResultDto> {
  const halted = reason === 'KILL_SWITCH_ACTIVE' || reason === 'GLOBAL_AI_PAUSED'
  const status = halted ? 'halted_kill_switch' : 'skipped_no_changes'
  const errorCode = reason === 'UNCHANGED' ? null : reason
  await persistSkippedOrHaltedRunBatch(db, {
    runId: run.runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    status,
    errorCode,
    nextScheduledScanAt: halted ? null : computeNextScanDate(inputs.policy, run.now),
    now: run.now
  })
  if (halted && options.throwOnBlocked) {
    throw new ConflictError(
      reason === 'GLOBAL_AI_PAUSED'
        ? 'Asisten AI sedang dijeda sementara oleh pengelola platform'
        : 'Asisten sedang dihentikan, pemeriksaan dibatalkan',
      reason
    )
  }
  return {
    run: buildRunDto({ ...options, ...run, status, errorCode }),
    insightsCreated: 0,
    proposalsCreated: 0,
    approvalsCreated: 0,
    proposalsSkippedDedupe: 0,
    autoSnoozed: reason === 'AUTO_SNOOZED',
    latestInsight: null
  }
}

export async function claimRunningScan(
  db: AppDatabase,
  options: SkipScanOptions,
  runId: string,
  now: Date
): Promise<ScanResultDto | null> {
  const staleBefore = new Date(now.getTime() - 90_000)
  const active = await db
    .select({
      id: aiAgentRuns.id,
      triggerType: aiAgentRuns.triggerType,
      startedAt: aiAgentRuns.startedAt
    })
    .from(aiAgentRuns)
    .where(
      and(
        eq(aiAgentRuns.workspaceId, options.workspaceId),
        eq(aiAgentRuns.status, 'running'),
        gte(aiAgentRuns.startedAt, staleBefore)
      )
    )
    .orderBy(desc(aiAgentRuns.startedAt))
    .limit(1)
  if (active[0]) {
    return {
      run: buildRunDto({
        ...options,
        runId: active[0].id,
        status: 'running',
        now: active[0].startedAt
      }),
      insightsCreated: 0,
      proposalsCreated: 0,
      approvalsCreated: 0,
      proposalsSkippedDedupe: 0,
      autoSnoozed: false,
      latestInsight: null
    }
  }
  await db.insert(aiAgentRuns).values({
    id: runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    status: 'running',
    startedAt: now,
    completedAt: null,
    createdAt: now
  })
  return null
}

export function buildScanRunStatement(
  db: AppDatabase,
  o: {
    runId: string
    workspaceId: string
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    modelId: string
    inputTokens: number
    outputTokens: number
    maskedContextDigest: string
    errorCode: string | null
    updateExistingRun?: boolean
    now: Date
  }
) {
  const fields = {
    status: 'completed' as const,
    modelId: o.modelId,
    inputTokens: o.inputTokens,
    outputTokens: o.outputTokens,
    maskedContextDigest: o.maskedContextDigest,
    errorCode: o.errorCode,
    completedAt: o.now
  }
  if (o.updateExistingRun) {
    return db
      .update(aiAgentRuns)
      .set(fields)
      .where(and(eq(aiAgentRuns.id, o.runId), eq(aiAgentRuns.workspaceId, o.workspaceId)))
  }
  return db.insert(aiAgentRuns).values({
    ...fields,
    id: o.runId,
    workspaceId: o.workspaceId,
    triggerType: o.triggerType,
    triggeredBy: o.triggeredBy,
    startedAt: o.now,
    createdAt: o.now
  })
}

export async function markRunningScanFailed(
  db: AppDatabase,
  workspaceId: string,
  runId: string,
  now: Date
): Promise<void> {
  await db
    .update(aiAgentRuns)
    .set({ status: 'failed', errorCode: 'SCAN_FAILED', completedAt: now })
    .where(
      and(
        eq(aiAgentRuns.id, runId),
        eq(aiAgentRuns.workspaceId, workspaceId),
        eq(aiAgentRuns.status, 'running')
      )
    )
}

export async function runWithScanTracking<T>(
  db: AppDatabase,
  workspaceId: string,
  runId: string,
  work: () => Promise<T>
): Promise<T> {
  try {
    return await work()
  } catch (error) {
    await markRunningScanFailed(db, workspaceId, runId, new Date())
    throw error
  }
}
