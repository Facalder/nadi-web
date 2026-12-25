import 'server-only'
import { BadRequestError } from '@/server/api/errors'
import { SCAN_INTERVAL_HOURS, type ScanIntervalHours } from '@/shared/enums'
import type { findWorkspaceAiPolicy, listAuditLogsCursor } from './governance.repository'
import type { AuditLogDto, GovernancePolicyDto } from './governance.types'

type PolicyRow = NonNullable<Awaited<ReturnType<typeof findWorkspaceAiPolicy>>>
type AuditLogRow = Awaited<ReturnType<typeof listAuditLogsCursor>>[number]

function normalizeScanInterval(raw: number): ScanIntervalHours {
  return SCAN_INTERVAL_HOURS.includes(raw as ScanIntervalHours) ? (raw as ScanIntervalHours) : 24
}

export function mapPolicyDto(row: PolicyRow): GovernancePolicyDto {
  return {
    workspaceId: row.workspaceId,
    proactiveScanEnabled: row.proactiveScanEnabled,
    scanIntervalHours: normalizeScanInterval(row.scanIntervalHours),
    lastProactiveScanAt: row.lastProactiveScanAt?.toISOString() ?? null,
    nextScheduledScanAt: row.nextScheduledScanAt?.toISOString() ?? null,
    lastDataMutatedAt: row.lastDataMutatedAt?.toISOString() ?? null,
    killSwitchActive: row.killSwitchActive,
    killSwitchReason: row.killSwitchReason,
    killSwitchTriggeredBy: row.killSwitchTriggeredBy,
    killSwitchTriggeredAt: row.killSwitchTriggeredAt?.toISOString() ?? null,
    maxPoAmountIdr: row.maxPoAmountIdr,
    maxDiscountPercent: row.maxDiscountPercent,
    managerMaxPoAmountIdr: row.managerMaxPoAmountIdr,
    managerMaxDiscountPercent: row.managerMaxDiscountPercent,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString()
  }
}

function parseJsonSafe(raw: string | null): unknown {
  if (!raw) {
    return null
  }
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return raw
  }
}

export function mapAuditLogDto(row: AuditLogRow): AuditLogDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    requestId: row.requestId,
    eventCategory: row.eventCategory,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    actorId: row.actorId,
    actorName: row.actorName ?? null,
    actorRole: row.actorRole,
    maskedDataRefs: parseJsonSafe(row.maskedDataRefsJson),
    initialDraft: parseJsonSafe(row.initialDraftJson),
    humanDiff: parseJsonSafe(row.humanDiffJson),
    executionStatus: row.executionStatus,
    occurredAt: row.occurredAt.toISOString()
  }
}

export function computeNextScanAt(
  enabled: boolean,
  intervalHours: number,
  currentNext: Date | null,
  intervalChanged: boolean,
  now: Date
): Date | null {
  if (!enabled) {
    return null
  }
  if (!currentNext || intervalChanged) {
    return new Date(now.getTime() + intervalHours * 60 * 60 * 1000)
  }
  return currentNext
}

export function validatePolicyLimits(params: {
  maxPoAmountIdr: number
  maxDiscountPercent: number
  managerMaxPoAmountIdr: number
  managerMaxDiscountPercent: number
}): void {
  if (params.managerMaxPoAmountIdr > params.maxPoAmountIdr) {
    throw new BadRequestError(
      'Batas PO delegasi manajer tidak boleh melebihi batas PO maksimum toko',
      'POLICY_DELEGATION_EXCEEDS_MAX'
    )
  }
  if (params.managerMaxDiscountPercent > params.maxDiscountPercent) {
    throw new BadRequestError(
      'Batas diskon delegasi manajer tidak boleh melebihi batas diskon maksimum toko',
      'POLICY_DELEGATION_EXCEEDS_MAX'
    )
  }
}
