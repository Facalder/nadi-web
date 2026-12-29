import 'server-only'
import type {
  AnnouncementTone,
  MaintenanceMode,
  ScheduledMaintenanceMode,
  SystemCronRunStatus,
  SystemErrorSource
} from '@/shared/platform-schemas'

export type PlatformSettingsRow = {
  id: string
  maintenanceMode: MaintenanceMode
  maintenanceMessage: string | null
  maintenanceEstimatedEndAt: Date | null
  maintenanceScheduledStartAt: Date | null
  maintenanceScheduledMode: ScheduledMaintenanceMode | null
  announcementEnabled: boolean
  announcementMessage: string | null
  announcementTone: AnnouncementTone
  announcementExpiresAt: Date | null
  registrationEnabled: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string | null
  supportWhatsapp: string | null
  supportEmail: string | null
  updatedBy: string | null
  createdAt: Date
  updatedAt: Date
}

export type EffectivePlatformControls = {
  maintenanceMode: MaintenanceMode
  configuredMode: MaintenanceMode
  maintenanceMessage: string | null
  maintenanceEstimatedEndAt: Date | null
  maintenanceScheduledStartAt: Date | null
  maintenanceScheduledMode: ScheduledMaintenanceMode | null
  announcementEnabled: boolean
  announcementMessage: string | null
  announcementTone: AnnouncementTone
  announcementExpiresAt: Date | null
  registrationEnabled: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string | null
  supportWhatsapp: string | null
  supportEmail: string | null
  updatedBy: string | null
  updatedAt: Date | null
}

export type RecordCronRunInput = {
  cronExpression: string
  status: SystemCronRunStatus
  durationMs: number
  expiredProposalsCount?: number
  workspacesDueCount?: number
  workspacesScannedCount?: number
  workspacesSkippedCount?: number
  workspacesFailedCount?: number
  trashPurgedCount?: number
  errorCode?: string | null
  startedAt: Date
  completedAt: Date
}

export type RecordSystemErrorInput = {
  source: SystemErrorSource
  code: string
  statusCode?: number
  routePattern: string
  method?: string | null
  requestId?: string | null
  occurrenceCount?: number
  occurredAt?: Date
}
