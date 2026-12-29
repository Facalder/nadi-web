import 'server-only'
import {
  resolveEffectiveMaintenanceMode,
  type AdminPlatformControlsDto,
  type PublicPlatformStatusDto
} from '@/shared/platform-schemas'
import type { EffectivePlatformControls, PlatformSettingsRow } from './platform.types'

export type CachedPlatformSettings = {
  maintenanceMode: PlatformSettingsRow['maintenanceMode']
  maintenanceMessage: string | null
  maintenanceEstimatedEndAt: string | null
  maintenanceScheduledStartAt: string | null
  maintenanceScheduledMode: PlatformSettingsRow['maintenanceScheduledMode']
  announcementEnabled: boolean
  announcementMessage: string | null
  announcementTone: PlatformSettingsRow['announcementTone']
  announcementExpiresAt: string | null
  registrationEnabled: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string | null
  supportWhatsapp: string | null
  supportEmail: string | null
  updatedBy: string | null
  updatedAt: string | null
}

export function defaultControls(): EffectivePlatformControls {
  return {
    maintenanceMode: 'normal',
    configuredMode: 'normal',
    maintenanceMessage: null,
    maintenanceEstimatedEndAt: null,
    maintenanceScheduledStartAt: null,
    maintenanceScheduledMode: null,
    announcementEnabled: false,
    announcementMessage: null,
    announcementTone: 'info',
    announcementExpiresAt: null,
    registrationEnabled: true,
    aiGlobalPaused: false,
    aiGlobalPauseReason: null,
    supportWhatsapp: null,
    supportEmail: null,
    updatedBy: null,
    updatedAt: null
  }
}

export function parseDateOrNull(raw: string | Date | null | undefined): Date | null {
  if (!raw) return null
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function toCachedSettings(row: PlatformSettingsRow): CachedPlatformSettings {
  return {
    maintenanceMode: row.maintenanceMode,
    maintenanceMessage: row.maintenanceMessage,
    maintenanceEstimatedEndAt: row.maintenanceEstimatedEndAt?.toISOString() ?? null,
    maintenanceScheduledStartAt: row.maintenanceScheduledStartAt?.toISOString() ?? null,
    maintenanceScheduledMode: row.maintenanceScheduledMode,
    announcementEnabled: row.announcementEnabled,
    announcementMessage: row.announcementMessage,
    announcementTone: row.announcementTone,
    announcementExpiresAt: row.announcementExpiresAt?.toISOString() ?? null,
    registrationEnabled: row.registrationEnabled,
    aiGlobalPaused: row.aiGlobalPaused,
    aiGlobalPauseReason: row.aiGlobalPauseReason,
    supportWhatsapp: row.supportWhatsapp,
    supportEmail: row.supportEmail,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString()
  }
}

export function hydrateControls(raw: CachedPlatformSettings, now: Date): EffectivePlatformControls {
  const scheduledStartAt = parseDateOrNull(raw.maintenanceScheduledStartAt)
  const effectiveMode = resolveEffectiveMaintenanceMode(
    {
      maintenanceMode: raw.maintenanceMode,
      maintenanceScheduledStartAt: scheduledStartAt,
      maintenanceScheduledMode: raw.maintenanceScheduledMode
    },
    now
  )
  return {
    maintenanceMode: effectiveMode,
    configuredMode: raw.maintenanceMode,
    maintenanceMessage: raw.maintenanceMessage,
    maintenanceEstimatedEndAt: parseDateOrNull(raw.maintenanceEstimatedEndAt),
    maintenanceScheduledStartAt: scheduledStartAt,
    maintenanceScheduledMode: raw.maintenanceScheduledMode,
    announcementEnabled: raw.announcementEnabled,
    announcementMessage: raw.announcementMessage,
    announcementTone: raw.announcementTone,
    announcementExpiresAt: parseDateOrNull(raw.announcementExpiresAt),
    registrationEnabled: raw.registrationEnabled,
    aiGlobalPaused: raw.aiGlobalPaused,
    aiGlobalPauseReason: raw.aiGlobalPauseReason,
    supportWhatsapp: raw.supportWhatsapp,
    supportEmail: raw.supportEmail,
    updatedBy: raw.updatedBy,
    updatedAt: parseDateOrNull(raw.updatedAt)
  }
}

export function mapToPublicPlatformStatus(
  controls: EffectivePlatformControls,
  now: Date,
  appVersion: string
): PublicPlatformStatusDto {
  const scheduledUpcoming =
    controls.configuredMode === 'normal' &&
    controls.maintenanceScheduledStartAt &&
    controls.maintenanceScheduledMode &&
    controls.maintenanceScheduledStartAt.getTime() > now.getTime()
      ? {
          startAt: controls.maintenanceScheduledStartAt.toISOString(),
          mode: controls.maintenanceScheduledMode,
          message: controls.maintenanceMessage,
          estimatedEndAt: controls.maintenanceEstimatedEndAt?.toISOString() ?? null
        }
      : null

  const announcementActive =
    controls.announcementEnabled &&
    Boolean(controls.announcementMessage) &&
    (!controls.announcementExpiresAt || controls.announcementExpiresAt.getTime() > now.getTime())

  return {
    maintenanceMode: controls.maintenanceMode,
    configuredMode: controls.configuredMode,
    maintenanceMessage: controls.maintenanceMessage,
    maintenanceEstimatedEndAt: controls.maintenanceEstimatedEndAt?.toISOString() ?? null,
    scheduledMaintenance: scheduledUpcoming,
    announcement: announcementActive
      ? {
          enabled: true,
          message: controls.announcementMessage ?? '',
          tone: controls.announcementTone,
          expiresAt: controls.announcementExpiresAt?.toISOString() ?? null
        }
      : null,
    registrationEnabled: controls.registrationEnabled,
    aiGlobalPaused: controls.aiGlobalPaused,
    aiGlobalPauseReason: controls.aiGlobalPauseReason,
    supportContact: {
      whatsapp: controls.supportWhatsapp,
      email: controls.supportEmail
    },
    appVersion,
    serverTime: now.toISOString()
  }
}

export function mapToAdminPlatformControls(
  controls: EffectivePlatformControls
): AdminPlatformControlsDto {
  return {
    maintenanceMode: controls.configuredMode,
    effectiveMaintenanceMode: controls.maintenanceMode,
    maintenanceMessage: controls.maintenanceMessage,
    maintenanceEstimatedEndAt: controls.maintenanceEstimatedEndAt?.toISOString() ?? null,
    maintenanceScheduledStartAt: controls.maintenanceScheduledStartAt?.toISOString() ?? null,
    maintenanceScheduledMode: controls.maintenanceScheduledMode,
    announcementEnabled: controls.announcementEnabled,
    announcementMessage: controls.announcementMessage,
    announcementTone: controls.announcementTone,
    announcementExpiresAt: controls.announcementExpiresAt?.toISOString() ?? null,
    registrationEnabled: controls.registrationEnabled,
    aiGlobalPaused: controls.aiGlobalPaused,
    aiGlobalPauseReason: controls.aiGlobalPauseReason,
    supportWhatsapp: controls.supportWhatsapp,
    supportEmail: controls.supportEmail,
    updatedBy: controls.updatedBy,
    updatedAt: controls.updatedAt?.toISOString() ?? null
  }
}
