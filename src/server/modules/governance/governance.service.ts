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
import { normalizeScanIntervalMinutes } from '@/shared/scan-schedule'
import {
  computeNextScanAtMinutes,
  mapAuditLogDto,
  mapPolicyDto,
  validatePolicyLimits
} from './governance-mapper'
import { finalizeKillSwitchActivated, finalizeKillSwitchResumed } from './governance-notifications'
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
    throw new NotFoundError('Aturan asisten toko tidak ditemukan')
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
  if (Object.values(input).every((value) => value === undefined)) {
    throw new BadRequestError('Tidak ada perubahan kebijakan yang dikirimkan')
  }

  const db = requireDb(bindings)
  const existing = await findWorkspaceAiPolicy(db, workspace.workspaceId)
  if (!existing) {
    throw new NotFoundError('Aturan asisten toko tidak ditemukan')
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
  const existingMinutes = normalizeScanIntervalMinutes(
    existing.scanIntervalMinutes,
    existing.scanIntervalHours
  )
  const nextMinutes =
    input.scanIntervalMinutes ??
    (input.scanIntervalHours !== undefined ? input.scanIntervalHours * 60 : existingMinutes)
  const nextInterval = Math.max(1, Math.round(nextMinutes / 60))
  const now = new Date()
  const nextScheduledScanAt = computeNextScanAtMinutes(
    nextEnabled,
    nextMinutes,
    existing.nextScheduledScanAt,
    nextMinutes !== existingMinutes,
    now
  )
  const currentAuto = {
    autoRestockEnabled: existing.autoRestockEnabled,
    autoRestockMaxOrderIdr: existing.autoRestockMaxOrderIdr,
    autoRestockDailyMaxIdr: existing.autoRestockDailyMaxIdr
  }
  const nextAuto = {
    autoRestockEnabled: input.autoRestockEnabled ?? existing.autoRestockEnabled,
    autoRestockMaxOrderIdr: input.autoRestockMaxOrderIdr ?? existing.autoRestockMaxOrderIdr,
    autoRestockDailyMaxIdr: input.autoRestockDailyMaxIdr ?? existing.autoRestockDailyMaxIdr
  }

  await updateAiPolicyBatch(db, {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    updates: {
      proactiveScanEnabled: nextEnabled,
      scanIntervalHours: nextInterval,
      scanIntervalMinutes: nextMinutes,
      nextScheduledScanAt,
      maxPoAmountIdr: nextMaxPo,
      maxDiscountPercent: nextMaxDiscount,
      managerMaxPoAmountIdr: nextManagerPo,
      managerMaxDiscountPercent: nextManagerDiscount,
      ...nextAuto
    },
    humanDiffJson: JSON.stringify({
      before: {
        ...currentAuto,
        proactiveScanEnabled: existing.proactiveScanEnabled,
        scanIntervalHours: existing.scanIntervalHours,
        scanIntervalMinutes: existingMinutes,
        maxPoAmountIdr: existing.maxPoAmountIdr,
        maxDiscountPercent: existing.maxDiscountPercent,
        managerMaxPoAmountIdr: existing.managerMaxPoAmountIdr,
        managerMaxDiscountPercent: existing.managerMaxDiscountPercent
      },
      after: {
        ...nextAuto,
        proactiveScanEnabled: nextEnabled,
        scanIntervalHours: nextInterval,
        scanIntervalMinutes: nextMinutes,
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
    throw new NotFoundError('Aturan asisten toko tidak ditemukan setelah pembaruan')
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
    throw new NotFoundError('Aturan asisten toko tidak ditemukan')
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

  await finalizeKillSwitchActivated(
    {
      workspaceId: workspace.workspaceId,
      actorName: actor.name,
      reason,
      haltedProposalsCount,
      requestId
    },
    bindings
  )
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
    throw new NotFoundError('Aturan asisten toko tidak ditemukan')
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
  const intervalMinutes = normalizeScanIntervalMinutes(
    existing.scanIntervalMinutes,
    existing.scanIntervalHours
  )
  const nextScheduledScanAt = existing.proactiveScanEnabled
    ? new Date(now.getTime() + intervalMinutes * 60_000)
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

  await finalizeKillSwitchResumed(
    { workspaceId: workspace.workspaceId, actorName: actor.name, requestId },
    bindings
  )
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
