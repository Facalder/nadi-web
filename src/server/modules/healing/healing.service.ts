import 'server-only'
import { ConflictError } from '@/server/api/errors'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import {
  evaluateHealingGuard,
  HEALING_LIMITS,
  PLATFORM_PLAYBOOK_KEYS,
  sanitizeHealingSnapshot,
  WORKSPACE_PLAYBOOK_KEYS,
  type HealingPlaybookKey,
  type HealingScope,
  type HealingStatus,
  type HealingTrigger,
  type PlatformPlaybookKey,
  type SelfHealExecutionDto,
  type WorkspacePlaybookKey
} from '@/shared/healing-schemas'
import {
  healStaleAiRuns,
  healStaleBroadcastLeases,
  healStaleWatchRuns
} from './healing-playbooks.repository'
import {
  claimHealingSlot,
  finishHealingExecutionBatch,
  listHealingExecutions,
  loadPlaybookHistory
} from './healing.repository'
import type { HealingExecutionRow, PlaybookExecutionOutcome } from './healing.types'

const SLOT_MS = HEALING_LIMITS.cooldownMinutes * 60_000

function parseSafeSnapshot(raw: string): Record<string, number | string | boolean> {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return sanitizeHealingSnapshot(parsed as Record<string, unknown>)
  } catch {
    return {}
  }
}

function toDto(row: HealingExecutionRow): SelfHealExecutionDto {
  return {
    id: row.id,
    scope: row.scope,
    workspaceId: row.workspaceId,
    playbookKey: row.playbookKey,
    trigger: row.trigger,
    status: row.status,
    affectedCount: row.affectedCount,
    before: parseSafeSnapshot(row.beforeJson),
    after: parseSafeSnapshot(row.afterJson),
    summary: row.summary,
    errorCode: row.errorCode,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null
  }
}

function buildInlineDto(params: {
  id?: string
  scope: HealingScope
  workspaceId: string | null
  playbookKey: HealingPlaybookKey
  trigger: HealingTrigger
  status: HealingStatus
  affectedCount?: number
  before?: Record<string, number | string | boolean>
  after?: Record<string, number | string | boolean>
  summary: string
  errorCode: string | null
  now: Date
}): SelfHealExecutionDto {
  const iso = params.now.toISOString()
  return {
    id: params.id ?? crypto.randomUUID(),
    scope: params.scope,
    workspaceId: params.workspaceId,
    playbookKey: params.playbookKey,
    trigger: params.trigger,
    status: params.status,
    affectedCount: params.affectedCount ?? 0,
    before: params.before ?? {},
    after: params.after ?? {},
    summary: params.summary,
    errorCode: params.errorCode,
    startedAt: iso,
    completedAt: iso
  }
}

async function executePlaybook(
  db: AppDatabase,
  playbookKey: HealingPlaybookKey,
  workspaceId: string | null,
  now: Date
): Promise<PlaybookExecutionOutcome> {
  switch (playbookKey) {
    case 'platform_stale_watch_runs':
      return healStaleWatchRuns(db, now)
    case 'platform_stale_broadcast_leases':
      return healStaleBroadcastLeases(db, now)
    case 'platform_stale_ai_runs':
      return healStaleAiRuns(db, now, null)
    case 'workspace_stale_ai_runs':
      return healStaleAiRuns(db, now, workspaceId)
  }
}

async function runSinglePlaybook(params: {
  db: AppDatabase
  scope: HealingScope
  workspaceId: string | null
  playbookKey: HealingPlaybookKey
  trigger: HealingTrigger
  actorId: string | null
  actorRole: string
  now: Date
}): Promise<SelfHealExecutionDto> {
  const history = await loadPlaybookHistory(params.db, params)
  const guard = evaluateHealingGuard({
    recentStatuses: history.recentStatuses,
    runsInLastHour: history.runsInLastHour,
    lastStartedAtMs: history.lastStartedAtMs,
    nowMs: params.now.getTime(),
    cooldownMinutes: params.trigger === 'manual' ? 0 : HEALING_LIMITS.cooldownMinutes
  })
  if (guard !== 'allow') {
    const isCircuit = guard === 'blocked_circuit_open'
    return buildInlineDto({
      ...params,
      status: isCircuit ? 'blocked_circuit_open' : 'skipped',
      summary: isCircuit
        ? 'Pemulihan otomatis dihentikan sementara karena gagal berturut-turut.'
        : 'Pemulihan dilewati karena masih dalam masa jeda atau batas per jam.',
      errorCode: isCircuit ? 'CIRCUIT_OPEN' : null
    })
  }

  const slotKey = `${params.scope}:${params.workspaceId ?? 'platform'}:${params.playbookKey}:${Math.floor(params.now.getTime() / SLOT_MS)}`
  const executionId = await claimHealingSlot(params.db, { ...params, slotKey })
  if (!executionId) {
    return buildInlineDto({
      ...params,
      status: 'skipped',
      summary: 'Pemulihan untuk jendela waktu ini sudah berjalan.',
      errorCode: 'SLOT_ALREADY_CLAIMED'
    })
  }

  try {
    const outcome = await executePlaybook(
      params.db,
      params.playbookKey,
      params.workspaceId,
      params.now
    )
    const before = sanitizeHealingSnapshot(outcome.before)
    const after = sanitizeHealingSnapshot(outcome.after)
    await finishHealingExecutionBatch(params.db, {
      ...params,
      executionId,
      status: outcome.status,
      affectedCount: outcome.affectedCount,
      beforeJson: JSON.stringify(before),
      afterJson: JSON.stringify(after),
      summary: outcome.summary
    })
    return buildInlineDto({
      ...params,
      id: executionId,
      status: outcome.status,
      affectedCount: outcome.affectedCount,
      before,
      after,
      summary: outcome.summary,
      errorCode: null
    })
  } catch (error) {
    const errorCode = error instanceof Error ? error.name.slice(0, 64) : 'HEAL_FAILED'
    await finishHealingExecutionBatch(params.db, {
      ...params,
      executionId,
      status: 'failed',
      affectedCount: 0,
      beforeJson: '{}',
      afterJson: '{}',
      summary: 'Pemulihan otomatis gagal dijalankan.',
      errorCode
    })
    return buildInlineDto({
      ...params,
      id: executionId,
      status: 'failed',
      summary: 'Pemulihan otomatis gagal dijalankan.',
      errorCode
    })
  }
}

async function assertHealingAllowed(bindings: RuntimeBindings, now: Date): Promise<void> {
  const controls = await getEffectivePlatformControls(bindings, now)
  if (controls.maintenanceMode === 'full') {
    throw new ConflictError(
      'Pemulihan otomatis ditahan selama mode pemeliharaan penuh aktif',
      'HEALING_BLOCKED_MAINTENANCE'
    )
  }
}

export async function runPlatformHealing(
  actor: AuthActor,
  bindings: RuntimeBindings,
  options: { playbook?: PlatformPlaybookKey; trigger?: HealingTrigger; now?: Date } = {}
): Promise<SelfHealExecutionDto[]> {
  const now = options.now ?? new Date()
  await assertHealingAllowed(bindings, now)
  const db = requireDb(bindings)
  const playbooks = options.playbook ? [options.playbook] : [...PLATFORM_PLAYBOOK_KEYS]
  const results: SelfHealExecutionDto[] = []
  for (const playbookKey of playbooks) {
    results.push(
      await runSinglePlaybook({
        db,
        scope: 'platform',
        workspaceId: null,
        playbookKey,
        trigger: options.trigger ?? 'manual',
        actorId: actor.userId,
        actorRole: actor.role,
        now
      })
    )
  }
  return results
}

export async function runWorkspaceHealing(
  actor: AuthActor,
  bindings: RuntimeBindings,
  options: { playbook?: WorkspacePlaybookKey; trigger?: HealingTrigger; now?: Date } = {}
): Promise<SelfHealExecutionDto[]> {
  const workspaceId = actor.workspace?.workspaceId
  if (!workspaceId) {
    throw new ConflictError('Toko aktif tidak ditemukan', 'WORKSPACE_REQUIRED')
  }
  const now = options.now ?? new Date()
  await assertHealingAllowed(bindings, now)
  const db = requireDb(bindings)
  const playbooks = options.playbook ? [options.playbook] : [...WORKSPACE_PLAYBOOK_KEYS]
  const results: SelfHealExecutionDto[] = []
  for (const playbookKey of playbooks) {
    results.push(
      await runSinglePlaybook({
        db,
        scope: 'workspace',
        workspaceId,
        playbookKey,
        trigger: options.trigger ?? 'manual',
        actorId: actor.userId,
        actorRole: actor.role,
        now
      })
    )
  }
  return results
}

export async function listPlatformHealingExecutions(
  bindings: RuntimeBindings,
  limit: number
): Promise<SelfHealExecutionDto[]> {
  const rows = await listHealingExecutions(requireDb(bindings), {
    scope: 'platform',
    workspaceId: null,
    limit
  })
  return rows.map(toDto)
}

export async function listWorkspaceHealingExecutions(
  actor: AuthActor,
  bindings: RuntimeBindings,
  limit: number
): Promise<SelfHealExecutionDto[]> {
  const workspaceId = actor.workspace?.workspaceId
  if (!workspaceId) return []
  const rows = await listHealingExecutions(requireDb(bindings), {
    scope: 'workspace',
    workspaceId,
    limit
  })
  return rows.map(toDto)
}
