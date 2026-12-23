import 'server-only'
import { BadRequestError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import {
  computeNextScanAt,
  mapAuditLogDto,
  mapPolicyDto,
  validatePolicyLimits
} from './governance-mapper'
import {
  activateKillSwitchBatch,
  deactivateKillSwitchBatch,
  findWorkspaceAiPolicy,
  listAuditLogsCursor,
  updateAiPolicyBatch
} from './governance.repository'
import type {
  AuditLogDto,
  GovernancePolicyDto,
  KillSwitchActivateInput,
  KillSwitchResultDto,
  KillSwitchResumeInput,
  ListAuditLogsQuery,
  UpdateGovernancePolicyInput
} from './governance.types'

export async function getWorkspacePolicy(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<GovernancePolicyDto> {
  const workspace = requireActiveWorkspace(actor)
  const store = getCacheStore(bindings.CACHE_KV, bindings)
  try {
    const version = await store.getVersion('governance')
    const cached = await store.get<GovernancePolicyDto>(
      `governance:v${version}:${workspace.workspaceId}:policy`
    )
    if (cached) {
      return cached
    }
  } catch (error) {
    getLogger().warn({ err: error, workspaceId: workspace.workspaceId }, 'Cache get policy gagal')
  }

  const row = await findWorkspaceAiPolicy(requireDb(bindings), workspace.workspaceId)
  if (!row) {
    throw new NotFoundError('Kebijakan AI workspace tidak ditemukan')
  }
  const dto = mapPolicyDto(row)
  try {
    const version = await store.getVersion('governance')
    await store.set(`governance:v${version}:${workspace.workspaceId}:policy`, dto)
  } catch (error) {
    getLogger().warn({ err: error, workspaceId: workspace.workspaceId }, 'Cache set policy gagal')
  }
  return dto
}

export async function updateWorkspacePolicy(
  actor: AuthActor,
  input: UpdateGovernancePolicyInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<GovernancePolicyDto> {
  const workspace = requireActiveWorkspace(actor)
  if (
    input.proactiveScanEnabled === undefined &&
    input.scanIntervalHours === undefined &&
    input.maxPoAmountIdr === undefined &&
    input.maxDiscountPercent === undefined &&
    input.managerMaxPoAmountIdr === undefined &&
    input.managerMaxDiscountPercent === undefined
  ) {
    throw new BadRequestError('Tidak ada perubahan kebijakan yang dikirimkan')
  }

  const db = requireDb(bindings)
  const existing = await findWorkspaceAiPolicy(db, workspace.workspaceId)
  if (!existing) {
    throw new NotFoundError('Kebijakan AI workspace tidak ditemukan')
  }

  const nextMaxPo = input.maxPoAmountIdr ?? existing.maxPoAmountIdr
  const nextMaxDiscount = input.maxDiscountPercent ?? existing.maxDiscountPercent
  const nextManagerPo = input.managerMaxPoAmountIdr ?? existing.managerMaxPoAmountIdr
  const nextManagerDiscount = input.managerMaxDiscountPercent ?? existing.managerMaxDiscountPercent
  validatePolicyLimits({
    maxPoAmountIdr: nextMaxPo,
    maxDiscountPercent: nextMaxDiscount,
    managerMaxPoAmountIdr: nextManagerPo,
    managerMaxDiscountPercent: nextManagerDiscount
  })

  const nextEnabled = input.proactiveScanEnabled ?? existing.proactiveScanEnabled
  const nextInterval = input.scanIntervalHours ?? existing.scanIntervalHours
  const now = new Date()
  const nextScheduledScanAt = computeNextScanAt(
    nextEnabled,
    nextInterval,
    existing.nextScheduledScanAt,
    input.scanIntervalHours !== undefined && input.scanIntervalHours !== existing.scanIntervalHours,
    now
  )

  await updateAiPolicyBatch(db, {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    updates: {
      proactiveScanEnabled: nextEnabled,
      scanIntervalHours: nextInterval,
      nextScheduledScanAt,
      maxPoAmountIdr: nextMaxPo,
      maxDiscountPercent: nextMaxDiscount,
      managerMaxPoAmountIdr: nextManagerPo,
      managerMaxDiscountPercent: nextManagerDiscount
    },
    humanDiffJson: JSON.stringify({
      before: {
        proactiveScanEnabled: existing.proactiveScanEnabled,
        scanIntervalHours: existing.scanIntervalHours,
        maxPoAmountIdr: existing.maxPoAmountIdr,
        maxDiscountPercent: existing.maxDiscountPercent,
        managerMaxPoAmountIdr: existing.managerMaxPoAmountIdr,
        managerMaxDiscountPercent: existing.managerMaxDiscountPercent
      },
      after: {
        proactiveScanEnabled: nextEnabled,
        scanIntervalHours: nextInterval,
        maxPoAmountIdr: nextMaxPo,
        maxDiscountPercent: nextMaxDiscount,
        managerMaxPoAmountIdr: nextManagerPo,
        managerMaxDiscountPercent: nextManagerDiscount
      }
    }),
    requestId,
    now
  })

  await Promise.all([bumpModuleCache('governance', bindings), bumpModuleCache('hitl', bindings)])
  const updated = await findWorkspaceAiPolicy(db, workspace.workspaceId)
  if (!updated) {
    throw new NotFoundError('Kebijakan AI workspace tidak ditemukan setelah pembaruan')
  }
  return mapPolicyDto(updated)
}

export async function activateKillSwitch(
  actor: AuthActor,
  input: KillSwitchActivateInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<KillSwitchResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findWorkspaceAiPolicy(db, workspace.workspaceId)
  if (!existing) {
    throw new NotFoundError('Kebijakan AI workspace tidak ditemukan')
  }

  const now = new Date()
  const reason = input.reason.trim()
  const haltedProposalsCount = await activateKillSwitchBatch(db, {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    reason,
    previousKillSwitchActive: existing.killSwitchActive,
    requestId,
    now
  })

  await Promise.all([bumpModuleCache('governance', bindings), bumpModuleCache('hitl', bindings)])
  return {
    killSwitchActive: true,
    killSwitchReason: reason,
    killSwitchTriggeredAt: now.toISOString(),
    haltedProposalsCount
  }
}

export async function resumeKillSwitch(
  actor: AuthActor,
  input: KillSwitchResumeInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<KillSwitchResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findWorkspaceAiPolicy(db, workspace.workspaceId)
  if (!existing) {
    throw new NotFoundError('Kebijakan AI workspace tidak ditemukan')
  }
  if (!existing.killSwitchActive) {
    return {
      killSwitchActive: false,
      killSwitchReason: null,
      killSwitchTriggeredAt: existing.killSwitchTriggeredAt?.toISOString() ?? null,
      haltedProposalsCount: 0
    }
  }

  const now = new Date()
  const nextScheduledScanAt = existing.proactiveScanEnabled
    ? new Date(now.getTime() + existing.scanIntervalHours * 60 * 60 * 1000)
    : null

  await deactivateKillSwitchBatch(db, {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    nextScheduledScanAt,
    note: input.note?.trim() ?? null,
    requestId,
    now
  })

  await Promise.all([bumpModuleCache('governance', bindings), bumpModuleCache('hitl', bindings)])
  return {
    killSwitchActive: false,
    killSwitchReason: null,
    killSwitchTriggeredAt: existing.killSwitchTriggeredAt?.toISOString() ?? null,
    haltedProposalsCount: 0
  }
}

export async function listWorkspaceAuditLogs(
  actor: AuthActor,
  query: ListAuditLogsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<AuditLogDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listAuditLogsCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    eventCategory: query.eventCategory,
    entityType: query.entityType,
    cursorOccurredAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({
    timestamp: row.occurredAt,
    id: row.id
  }))
  return { ...page, items: page.items.map(mapAuditLogDto) }
}
