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
  businessTypeLabel: string | null
  status: WorkspaceStatus
  timezone: string
  currency: string
  logoUrl: string | null
  address: string | null
  phone: string | null
  receiptFooter: string | null
  taxRateBps: number
  serviceRateBps: number
  createdAt: string
}

export type WorkspaceProfileFormValues = {
  name: string
  businessType: BusinessType
  businessTypeLabel: string
  timezone: string
  address: string
  phone: string
  receiptFooter: string
  taxRateBps: string
  serviceRateBps: string
}

export type WorkspaceProfilePayload = Partial<
  Omit<WorkspaceProfileFormValues, 'taxRateBps' | 'serviceRateBps'>
> & {
  taxRateBps?: number
  serviceRateBps?: number
  logoAssetId?: string | null
}

export type GovernancePolicy = {
  workspaceId: string
  proactiveScanEnabled: boolean
  scanIntervalHours: ScanIntervalHours
  scanIntervalMinutes: number
  lastProactiveScanAt: string | null
  nextScheduledScanAt: string | null
  killSwitchActive: boolean
  killSwitchReason: string | null
  killSwitchTriggeredAt: string | null
  maxPoAmountIdr: number
  maxDiscountPercent: number
  managerMaxPoAmountIdr: number
  managerMaxDiscountPercent: number
  autoRestockEnabled: boolean
  autoRestockMaxOrderIdr: number
  autoRestockDailyMaxIdr: number
}

export type GovernancePolicyPayload = {
  proactiveScanEnabled: boolean
  scanIntervalMinutes: number
  maxPoAmountIdr: number
  maxDiscountPercent: number
  managerMaxPoAmountIdr: number
  managerMaxDiscountPercent: number
  autoRestockEnabled: boolean
  autoRestockMaxOrderIdr: number
  autoRestockDailyMaxIdr: number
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

export type TrashDetail = TrashEntry & {
  deletedByName: string | null
  preview: {
    kind: 'image' | 'pdf' | 'table' | 'fields'
    fields: { label: string; value: string }[]
    table: { columns: string[]; rows: string[][]; totalRows: number } | null
    fileUrl: string | null
  }
}

export type DeletionCodeResult = {
  sentTo: string
  resendInSeconds: number
}

export type DeletedWorkspace = {
  id: string
  name: string
  businessType: BusinessType
  businessTypeLabel: string | null
  deletedAt: string
  restoreUntil: string
}

export type AccountSessionItem = {
  id: string
  ipAddress: string | null
  userAgent: string | null
  createdAt: string
  expiresAt: string
  lastActiveAt: string | null
  isCurrent: boolean
  isActiveNow: boolean
}
