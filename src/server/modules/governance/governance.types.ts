import 'server-only'
import type { AuditEventCategory, ScanIntervalHours } from '@/shared/enums'

export type GovernancePolicyDto = {
  workspaceId: string
  proactiveScanEnabled: boolean
  scanIntervalHours: ScanIntervalHours
  scanIntervalMinutes: number
  lastProactiveScanAt: string | null
  nextScheduledScanAt: string | null
  lastDataMutatedAt: string | null
  killSwitchActive: boolean
  killSwitchReason: string | null
  killSwitchTriggeredBy: string | null
  killSwitchTriggeredAt: string | null
  maxPoAmountIdr: number
  maxDiscountPercent: number
  managerMaxPoAmountIdr: number
  managerMaxDiscountPercent: number
  autoRestockEnabled: boolean
  autoRestockMaxOrderIdr: number
  autoRestockDailyMaxIdr: number
  updatedBy: string | null
  updatedAt: string
}

export type UpdateGovernancePolicyInput = {
  proactiveScanEnabled?: boolean
  scanIntervalHours?: ScanIntervalHours
  scanIntervalMinutes?: number
  maxPoAmountIdr?: number
  maxDiscountPercent?: number
  managerMaxPoAmountIdr?: number
  managerMaxDiscountPercent?: number
  autoRestockEnabled?: boolean
  autoRestockMaxOrderIdr?: number
  autoRestockDailyMaxIdr?: number
}

export type KillSwitchActivateInput = {
  reason: string
}

export type KillSwitchResumeInput = {
  note?: string
}

export type KillSwitchResultDto = {
  killSwitchActive: boolean
  killSwitchReason: string | null
  killSwitchTriggeredAt: string | null
  haltedProposalsCount: number
}

export type ListAuditLogsQuery = {
  cursor?: string
  limit?: number
  eventCategory?: AuditEventCategory
  entityType?: string
}

export type AuditLogDto = {
  id: string
  workspaceId: string | null
  requestId: string | null
  eventCategory: AuditEventCategory
  action: string
  entityType: string
  entityId: string
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  maskedDataRefs: unknown
  initialDraft: unknown
  humanDiff: unknown
  executionStatus: string
  occurredAt: string
}
