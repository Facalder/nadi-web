import type {
  AuditEventCategory,
  BusinessType,
  ScanIntervalHours,
  TrashEntityType,
  WorkspaceStatus
} from '@/shared/enums'

export type WorkspaceProfile = {
  id: string
  ownerId: string
  name: string
  slug: string
  businessType: BusinessType
  status: WorkspaceStatus
  timezone: string
  currency: string
  logoUrl: string | null
  address: string | null
  phone: string | null
  receiptFooter: string | null
  createdAt: string
}

export type WorkspaceProfileFormValues = {
  name: string
  businessType: BusinessType
  timezone: string
  address: string
  phone: string
  receiptFooter: string
}

export type WorkspaceProfilePayload = Partial<WorkspaceProfileFormValues> & {
  logoAssetId?: string | null
}

export type GovernancePolicy = {
  workspaceId: string
  proactiveScanEnabled: boolean
  scanIntervalHours: ScanIntervalHours
  lastProactiveScanAt: string | null
  nextScheduledScanAt: string | null
  killSwitchActive: boolean
  killSwitchReason: string | null
  killSwitchTriggeredAt: string | null
  maxPoAmountIdr: number
  maxDiscountPercent: number
  managerMaxPoAmountIdr: number
  managerMaxDiscountPercent: number
}

export type GovernancePolicyPayload = {
  proactiveScanEnabled: boolean
  scanIntervalHours: ScanIntervalHours
  maxPoAmountIdr: number
  maxDiscountPercent: number
  managerMaxPoAmountIdr: number
  managerMaxDiscountPercent: number
}

export type AuditLogItem = {
  id: string
  requestId: string | null
  eventCategory: AuditEventCategory
  action: string
  entityType: string
  entityId: string
  actorId: string | null
  actorName: string | null
  actorRole: string | null
  initialDraft: unknown
  humanDiff: unknown
  executionStatus: string
  occurredAt: string
}

export type TrashEntry = {
  id: string
  entityType: TrashEntityType | string
  entityId: string
  displayName: string
  deletedAt: string
  purgeAfter: string
}

export type AccountSessionItem = {
  id: string
  token: string
  ipAddress?: string | null
  userAgent?: string | null
  createdAt: string
  expiresAt: string
}
